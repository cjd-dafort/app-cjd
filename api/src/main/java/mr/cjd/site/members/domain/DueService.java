package mr.cjd.site.members.domain;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import mr.cjd.site.cashbook.api.DueIncomes;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.CsvWriter;
import mr.cjd.site.members.infra.DueMonthRepository;
import mr.cjd.site.members.infra.DuePaymentMonthRepository;
import mr.cjd.site.members.infra.DuePaymentRepository;
import mr.cjd.site.members.infra.DueRepository;
import mr.cjd.site.members.infra.DueScaleAmountRepository;
import mr.cjd.site.members.infra.DueScaleRepository;
import mr.cjd.site.members.infra.MemberRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Barème, cotisations et paiements (US2 à US5). Le statut est calculé à la lecture (FR-005, research R2) : le payé est la
 * somme des paiements dont l'opération de caisse n'est pas annulée.
 */
@Service
public class DueService {

    static final String TYPE = "DUE";
    public static final String OVERPAYMENT = "OVERPAYMENT";
    /** Délai de grâce proposé : un mois impayé devient « dû » 30 jours après son 1er jour (hypothèse, à confirmer). */
    static final int DEFAULT_GRACE_DAYS = 30;

    static final int MONTHS = 12;

    private final MemberRepository members;
    private final DueScaleRepository scales;
    private final DueScaleAmountRepository scaleAmounts;
    private final DueMonthRepository dueMonths;
    private final DuePaymentMonthRepository paymentMonths;
    private final DueRepository dues;
    private final DuePaymentRepository payments;
    private final DueIncomes incomes;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    DueService(
            MemberRepository members,
            DueScaleRepository scales,
            DueScaleAmountRepository scaleAmounts,
            DueMonthRepository dueMonths,
            DuePaymentMonthRepository paymentMonths,
            DueRepository dues,
            DuePaymentRepository payments,
            DueIncomes incomes,
            ApplicationEventPublisher events,
            Clock clock) {
        this.members = members;
        this.scales = scales;
        this.scaleAmounts = scaleAmounts;
        this.dueMonths = dueMonths;
        this.paymentMonths = paymentMonths;
        this.dues = dues;
        this.payments = payments;
        this.incomes = incomes;
        this.events = events;
        this.clock = clock;
    }

    /** Choix de l'utilisateur devant un paiement supérieur au reste dû (US3-3). */
    public enum Overpayment {
        CARRY_FORWARD,
        KEEP
    }

    public record PaymentInput(BigDecimal amount, LocalDate paidOn, UUID accountId, Overpayment overpayment) {}

    /**
     * Ligne de suivi d'un membre pour un exercice. {@code monthly} est la mensualité actuelle (nulle si inconnue),
     * {@code due} le total de l'exercice, {@code months} les douze mois (septembre → août) ; {@code unallocated} est la
     * part de paiements qu'aucun mois ne peut encore recevoir. {@code paidThrough} est le dernier mois de la suite
     * continue de mois payés (0 = septembre), {@code dueMonths} les mois échus non soldés.
     */
    public record Line(
            Member member,
            Long monthly,
            Long due,
            long paid,
            Long remaining,
            long expectedToDate,
            long remainingDue,
            DueStatus status,
            List<DueCalculator.Month> months,
            Integer paidThrough,
            List<Integer> dueMonths,
            String customReason,
            long unallocated) {}

    /** Suivi d'un exercice (US1). {@code scaleAmounts} : montant par catégorie, nul = à confirmer. */
    public record Overview(
            int fiscalYear,
            boolean amountKnown,
            Map<MemberCategory, Long> scaleAmounts,
            int graceDays,
            Map<DueStatus, Long> counts,
            long collected,
            long expected,
            long expectedToDate,
            long remainingDue,
            int memberCount,
            long missingCategory,
            List<Line> lines) {}

    /** Paiement tel que l'historique le montre (US5). */
    public record PaymentView(
            UUID id, int fiscalYear, long amount, LocalDate paidOn, UUID cashTransactionId, boolean cancelled) {}

    public int currentYear() {
        return FiscalYear.of(LocalDate.now(clock)).start();
    }

    // ------------------------------------------------------------------ barème (US2)

    @Transactional(readOnly = true)
    public DueScale scale(int fiscalYear) {
        return scales.findById(fiscalYear).orElseThrow(() -> MemberErrors.notFound("Barème de cet exercice"));
    }

    @Transactional
    public DueScale setScale(int fiscalYear, BigDecimal amount, Integer graceDays, Integer version, UUID admin) {
        requireYear(fiscalYear);
        long value = amount(amount);
        var year = new FiscalYear(fiscalYear);
        int grace = graceDays == null ? DEFAULT_GRACE_DAYS : graceDays;
        if (grace < 0 || grace > 30) {
            throw MemberErrors.field("graceDays", "Le délai de paiement doit être compris entre 0 et 30 jours");
        }
        var scale = scales.findById(fiscalYear).orElse(null);
        if (scale == null) {
            scale = new DueScale(fiscalYear);
        } else if (version == null || version != scale.getVersion()) {
            throw MemberErrors.stale();
        }
        scale.set(value, grace, admin, clock.instant());
        scale = scales.saveAndFlush(scale);
        // Pont (T008) : le montant unique vaut pour les quatre catégories jusqu'à la saisie par catégorie (T013).
        for (var category : MemberCategory.values()) {
            scaleAmounts.save(new DueScaleAmount(fiscalYear, category, value));
        }
        scaleAmounts.flush();
        events.publishEvent(new ActivityPerformed(
                admin,
                "due.scale.updated",
                TYPE,
                String.valueOf(fiscalYear),
                "Barème " + year.label() + " : " + value + " MRU par mois",
                clock.instant()));
        return scale;
    }

    // ------------------------------------------------------------------ exceptions (US2-3)

    @Transactional
    public Due setException(UUID memberId, int fiscalYear, BigDecimal amount, String reason, UUID author) {
        requireYear(fiscalYear);
        requireMember(memberId);
        if (amount == null || amount.signum() < 0 || amount.stripTrailingZeros().scale() > 0) {
            throw MemberErrors.field(
                    "amount", "La mensualité doit être un nombre entier de MRU (0 pour une exonération)");
        }
        var motive = reason == null ? "" : reason.strip();
        if (motive.isEmpty()) {
            throw MemberErrors.field("reason", "Indiquez le motif de la réduction ou de l'exonération");
        }
        if (motive.length() > 500) {
            throw MemberErrors.field("reason", "Le motif ne doit pas dépasser 500 caractères");
        }
        var due = dueOf(memberId, fiscalYear);
        due.setException(amount.longValueExact(), motive);
        dues.flush();
        log(
                author,
                "due.exception.set",
                memberId,
                "Cotisation particulière " + new FiscalYear(fiscalYear).label() + " : " + amount.longValueExact()
                        + " MRU par mois");
        return due;
    }

    @Transactional
    public void clearException(UUID memberId, int fiscalYear, UUID author) {
        dues.findByMemberIdAndFiscalYear(memberId, fiscalYear).ifPresent(due -> {
            due.clearException();
            dues.flush();
            log(author, "due.exception.cleared", memberId, "Retour au barème " + new FiscalYear(fiscalYear).label());
        });
    }

    // ------------------------------------------------------------------ paiements (US3)

    /** Enregistre un paiement et sa recette en caisse, dans la même transaction (FR-004). */
    @Transactional
    public List<DuePayment> pay(UUID memberId, int fiscalYear, PaymentInput input, UUID author) {
        requireYear(fiscalYear);
        var member = requireMember(memberId);
        if (member.isAnonymized()) {
            throw MemberErrors.conflict("ANONYMIZED", "Ce membre a été anonymisé : aucun paiement possible.");
        }
        long amount = amount(input.amount());
        if (input.paidOn() == null) {
            throw MemberErrors.field("paidOn", "Indiquez la date du paiement");
        }
        if (input.accountId() == null) {
            throw MemberErrors.field("accountId", "Choisissez le compte de trésorerie");
        }
        var line = line(member, fiscalYear);
        var remaining = line.remaining();
        var recorded = new ArrayList<DuePayment>();
        if (remaining != null && amount > remaining) {
            if (input.overpayment() == null) {
                throw new ApiError(
                                HttpStatus.CONFLICT,
                                "Confirmation demandée",
                                "Ce paiement dépasse le reste de l'exercice (" + remaining
                                        + " MRU). Voulez-vous lier l'excédent à l'exercice suivant ?")
                        .with("code", OVERPAYMENT)
                        .with("remaining", remaining)
                        .with("warnings", List.of(Map.of("code", OVERPAYMENT, "message", "Paiement supérieur au dû")));
            }
            if (input.overpayment() == Overpayment.CARRY_FORWARD) {
                if (remaining > 0) {
                    recorded.add(record(member, fiscalYear, remaining, input, author));
                }
                recorded.add(record(member, fiscalYear + 1, amount - remaining, input, author));
                return recorded;
            }
        }
        recorded.add(record(member, fiscalYear, amount, input, author));
        return recorded;
    }

    private DuePayment record(Member member, int fiscalYear, long amount, PaymentInput input, UUID author) {
        requireYear(fiscalYear);
        var due = dueOf(member.getId(), fiscalYear);
        // Libellé sans donnée personnelle : la caisse garde l'opération même si le membre est anonymisé (FR-007).
        var label = "Cotisation " + new FiscalYear(fiscalYear).label();
        var transaction = incomes.record(input.accountId(), input.paidOn(), amount, label, author);
        var payment = payments.saveAndFlush(
                new DuePayment(due.getId(), transaction, amount, input.paidOn(), author, clock.instant()));
        log(
                author,
                "due.payment.recorded",
                member.getId(),
                "Paiement de cotisation " + new FiscalYear(fiscalYear).label() + " : " + amount + " MRU");
        return payment;
    }

    /** Annulation d'un paiement (administrateur, US3-4) : contre-passation en caisse, statut recalculé. */
    @Transactional
    public void cancelPayment(UUID paymentId, String reason, UUID admin) {
        var payment = payments.findById(paymentId).orElseThrow(() -> MemberErrors.notFound("Paiement"));
        if (!incomes.cancelled(List.of(payment.getCashTransactionId())).isEmpty()) {
            throw MemberErrors.conflict("ALREADY_CANCELLED", "Ce paiement est déjà annulé.");
        }
        incomes.cancel(payment.getCashTransactionId(), reason, admin);
        var due = dues.findById(payment.getDueId()).orElseThrow();
        log(
                admin,
                "due.payment.cancelled",
                due.getMemberId(),
                "Paiement de cotisation annulé : " + payment.getAmount() + " MRU");
    }

    // ------------------------------------------------------------------ suivi (US4) et historique (US5)

    @Transactional(readOnly = true)
    public Overview overview(int fiscalYear, DueStatus filter) {
        return overview(fiscalYear, filter, null);
    }

    @Transactional(readOnly = true)
    public Overview overview(int fiscalYear, DueStatus filter, MemberCategory category) {
        requireYear(fiscalYear);
        var data = load(fiscalYear, dues.findByFiscalYear(fiscalYear));
        var active = members.findByStatusOrderBySearchKeyAsc(MemberStatus.ACTIVE);
        var lines = new ArrayList<Line>();
        var counts = new HashMap<DueStatus, Long>();
        for (var status : DueStatus.values()) {
            counts.put(status, 0L);
        }
        long expected = 0;
        long expectedToDate = 0;
        long remainingDue = 0;
        long missingCategory = 0;
        for (var member : active) {
            if (member.getCategory() == null) {
                missingCategory++;
            }
            // La catégorie restreint tout le suivi (compteurs, totaux, lignes, export) ; le statut ne filtre que les
            // lignes.
            if (category != null && category != member.getCategory()) {
                continue;
            }
            var line = line(member, data);
            counts.merge(line.status(), 1L, Long::sum);
            expected += line.due() == null ? 0 : line.due();
            expectedToDate += line.expectedToDate();
            remainingDue += line.remainingDue();
            if (filter == null || filter == line.status()) {
                lines.add(line);
            }
        }
        // Total encaissé de l'exercice : tous les paiements non annulés, anciens membres compris (SC-002).
        long collected = data.payments().values().stream()
                .flatMap(List::stream)
                .mapToLong(ActivePayment::amount)
                .sum();
        var amounts = new java.util.LinkedHashMap<MemberCategory, Long>();
        for (var c : MemberCategory.values()) {
            amounts.put(c, data.amounts().get(c));
        }
        return new Overview(
                fiscalYear,
                data.scale() != null,
                amounts,
                data.scale() == null ? DEFAULT_GRACE_DAYS : data.scale().getGraceDays(),
                counts,
                collected,
                expected,
                expectedToDate,
                remainingDue,
                (int) counts.values().stream().mapToLong(Long::longValue).sum(),
                missingCategory,
                lines);
    }

    /** Export CSV (US4-3) : membre, statut, montant dû, payé, reste ; inscrit au journal. */
    @Transactional
    public byte[] export(int fiscalYear, DueStatus filter, UUID author) {
        return export(fiscalYear, filter, null, author);
    }

    @Transactional
    public byte[] export(int fiscalYear, DueStatus filter, MemberCategory category, UUID author) {
        var overview = overview(fiscalYear, filter, category);
        var header = new ArrayList<>(List.of("Membre", "Catégorie", "Statut", "Mensualité (MRU)"));
        header.addAll(MONTH_LABELS);
        header.addAll(List.of("Payé (MRU)", "Reste dû à ce jour (MRU)"));
        var csv = new CsvWriter().line(header);
        for (var line : overview.lines()) {
            var row = new ArrayList<String>();
            row.add(line.member().getName());
            row.add(label(line.member().getCategory()));
            row.add(label(line.status()));
            row.add(line.monthly() == null ? "[MONTANT DE LA COTISATION À CONFIRMER]" : String.valueOf(line.monthly()));
            for (var month : line.months()) {
                row.add(label(month.state()));
            }
            row.add(String.valueOf(line.paid()));
            row.add(String.valueOf(line.remainingDue()));
            csv.line(row);
        }
        events.publishEvent(new ActivityPerformed(
                author,
                "due.export",
                "DUE_EXPORT",
                String.valueOf(fiscalYear),
                "Export CSV des cotisations " + new FiscalYear(fiscalYear).label() + " : "
                        + overview.lines().size() + " membre(s)",
                clock.instant()));
        return csv.bytes();
    }

    /** Ligne de suivi d'un membre actif pour l'exercice courant (SPEC 021 : éligibilité à la carte). */
    @Transactional(readOnly = true)
    public java.util.Optional<Line> currentLine(UUID memberId) {
        return overview(currentYear(), null).lines().stream()
                .filter(l -> l.member().getId().equals(memberId))
                .findFirst();
    }

    /** Statut du membre pour l'exercice courant (liste du registre). */
    @Transactional(readOnly = true)
    public Map<UUID, DueStatus> currentStatuses() {
        var overview = overview(currentYear(), null);
        return overview.lines().stream()
                .collect(Collectors.toMap(l -> l.member().getId(), Line::status));
    }

    @Transactional(readOnly = true)
    public List<PaymentView> history(UUID memberId) {
        var memberDues = dues.findByMemberId(memberId);
        var years = memberDues.stream().collect(Collectors.toMap(Due::getId, Due::getFiscalYear));
        var list = payments.findByDueIdIn(years.keySet());
        var cancelled = incomes.cancelled(
                list.stream().map(DuePayment::getCashTransactionId).toList());
        return list.stream()
                .map(p -> new PaymentView(
                        p.getId(),
                        years.get(p.getDueId()),
                        p.getAmount(),
                        p.getPaidOn(),
                        p.getCashTransactionId(),
                        cancelled.contains(p.getCashTransactionId())))
                .sorted(Comparator.comparingInt(PaymentView::fiscalYear)
                        .reversed()
                        .thenComparing(PaymentView::paidOn))
                .toList();
    }

    /** Mois de l'exercice, de septembre à août (libellés de la maquette). */
    public static final List<String> MONTH_LABELS =
            List.of("sept.", "oct.", "nov.", "déc.", "janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août");

    public static String label(DueStatus status) {
        return switch (status) {
            case UNKNOWN_AMOUNT -> "Montant à confirmer";
            case EXEMPT -> "Exempté";
            case UP_TO_DATE -> "À jour";
            case PARTIAL -> "Partiel";
            case LATE -> "En retard";
        };
    }

    public static String label(MonthState state) {
        return switch (state) {
            case PAID -> "Payé";
            case PARTIAL -> "Partiel";
            case DUE -> "Dû";
            case UPCOMING -> "À venir";
            case EXEMPT -> "Exempté";
            case NOT_OWED -> "Non concerné";
        };
    }

    public static String label(MemberCategory category) {
        if (category == null) {
            return "";
        }
        return switch (category) {
            case STUDENT -> "Étudiant";
            case ACTIVE_MEMBER -> "Membre actif";
            case BOARD -> "Bureau";
            case SUPPORTER -> "Sympathisant";
        };
    }

    // ------------------------------------------------------------------ calculs

    /** Paiement non annulé, avec ses parts par mois. */
    record ActivePayment(UUID id, long amount, long[] parts) {

        long allocated() {
            return java.util.Arrays.stream(parts).sum();
        }
    }

    /** Ce qu'il faut lire en base pour calculer un exercice (une lecture par table, pas une par membre). */
    record YearData(
            int fiscalYear,
            DueScale scale,
            Map<MemberCategory, Long> amounts,
            Map<UUID, Due> dues,
            Map<UUID, Map<Integer, DueCalculator.Frozen>> frozen,
            Map<UUID, List<ActivePayment>> payments) {}

    YearData load(int fiscalYear, List<Due> yearDues) {
        var scale = scales.findById(fiscalYear).orElse(null);
        var amounts = new HashMap<MemberCategory, Long>();
        scaleAmounts.findByFiscalYear(fiscalYear).forEach(a -> amounts.put(a.getCategory(), a.getAmount()));
        var byMember = yearDues.stream().collect(Collectors.toMap(Due::getMemberId, Function.identity()));
        var ids = yearDues.stream().map(Due::getId).toList();
        var frozen = new HashMap<UUID, Map<Integer, DueCalculator.Frozen>>();
        var payments = new HashMap<UUID, List<ActivePayment>>();
        if (!ids.isEmpty()) {
            dueMonths
                    .findByDueIdIn(ids)
                    .forEach(m -> frozen.computeIfAbsent(m.getDueId(), k -> new HashMap<>())
                            .put(m.getMonth(), new DueCalculator.Frozen(m.getAmount(), m.getOrigin())));
            var list = this.payments.findByDueIdIn(ids);
            Set<UUID> cancelled = incomes.cancelled(
                    list.stream().map(DuePayment::getCashTransactionId).toList());
            var active = list.stream()
                    .filter(p -> !cancelled.contains(p.getCashTransactionId()))
                    .toList();
            var parts = new HashMap<UUID, long[]>();
            if (!active.isEmpty()) {
                paymentMonths
                        .findByPaymentIdIn(
                                active.stream().map(DuePayment::getId).toList())
                        .forEach(m -> parts.computeIfAbsent(m.getPaymentId(), k -> new long[DueCalculator.MONTHS])[
                                        m.getMonth()] +=
                                m.getAmount());
            }
            // Ordre chronologique : la répartition d'un paiement sans parts commence par le plus ancien.
            active.stream()
                    .sorted(Comparator.comparing(DuePayment::getPaidOn).thenComparing(DuePayment::getId))
                    .forEach(p -> payments.computeIfAbsent(p.getDueId(), k -> new ArrayList<>())
                            .add(new ActivePayment(
                                    p.getId(),
                                    p.getAmount(),
                                    parts.getOrDefault(p.getId(), new long[DueCalculator.MONTHS]))));
        }
        return new YearData(fiscalYear, scale, amounts, byMember, frozen, payments);
    }

    /** Ligne de suivi d'un membre dans les données d'un exercice. */
    Line line(Member member, YearData data) {
        var due = data.dues().get(member.getId());
        var parts = new long[DueCalculator.MONTHS];
        long unallocated = 0;
        long paid = 0;
        if (due != null) {
            for (var payment : data.payments().getOrDefault(due.getId(), List.of())) {
                for (int i = 0; i < parts.length; i++) {
                    parts[i] += payment.parts()[i];
                }
                unallocated += payment.amount() - payment.allocated();
                paid += payment.amount();
            }
        }
        var scale = data.scale() == null
                ? null
                : new DueCalculator.Scale(data.amounts(), data.scale().getGraceDays());
        var result = DueCalculator.compute(new DueCalculator.Input(
                data.fiscalYear(),
                DueCalculator.Subject.of(member),
                scale,
                due == null ? null : due.getCustomAmount(),
                due == null ? Map.of() : data.frozen().getOrDefault(due.getId(), Map.of()),
                parts,
                unallocated,
                LocalDate.now(clock)));
        Long monthly = due != null && due.getCustomAmount() != null && due.getCustomAmount() > 0
                ? due.getCustomAmount()
                : member.getCategory() == null ? null : data.amounts().get(member.getCategory());
        boolean known = result.status() != DueStatus.UNKNOWN_AMOUNT || result.due() > 0;
        return new Line(
                member,
                monthly,
                known ? result.due() : null,
                paid,
                known ? result.remaining() : null,
                result.expectedToDate(),
                result.remainingDue(),
                result.status(),
                result.months(),
                result.paidThrough(),
                result.dueMonths(),
                due == null ? null : due.getCustomReason(),
                result.unallocated());
    }

    /** Ligne d'un membre pour un exercice (lectures limitées à son exercice). */
    Line line(Member member, int fiscalYear) {
        var due = dues.findByMemberIdAndFiscalYear(member.getId(), fiscalYear)
                .map(List::of)
                .orElse(List.of());
        return line(member, load(fiscalYear, due));
    }

    private Due dueOf(UUID memberId, int fiscalYear) {
        return dues.findByMemberIdAndFiscalYear(memberId, fiscalYear)
                .orElseGet(() -> dues.saveAndFlush(new Due(memberId, fiscalYear)));
    }

    private Member requireMember(UUID id) {
        return members.findById(id).orElseThrow(() -> MemberErrors.notFound("Membre"));
    }

    private static void requireYear(int fiscalYear) {
        if (fiscalYear < 2000 || fiscalYear > 2100) {
            throw MemberErrors.field("fiscalYear", "Exercice hors plage");
        }
    }

    private static long amount(BigDecimal amount) {
        if (amount == null
                || amount.signum() <= 0
                || amount.stripTrailingZeros().scale() > 0) {
            throw MemberErrors.field("amount", MemberErrors.AMOUNT);
        }
        try {
            return amount.longValueExact();
        } catch (ArithmeticException e) {
            throw MemberErrors.field("amount", MemberErrors.AMOUNT);
        }
    }

    private void log(UUID author, String action, UUID memberId, String label) {
        events.publishEvent(
                new ActivityPerformed(author, action, MemberService.TYPE, memberId.toString(), label, clock.instant()));
    }
}
