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
import mr.cjd.site.members.infra.DuePaymentRepository;
import mr.cjd.site.members.infra.DueRepository;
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
    private final DueRepository dues;
    private final DuePaymentRepository payments;
    private final DueIncomes incomes;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    DueService(
            MemberRepository members,
            DueScaleRepository scales,
            DueRepository dues,
            DuePaymentRepository payments,
            DueIncomes incomes,
            ApplicationEventPublisher events,
            Clock clock) {
        this.members = members;
        this.scales = scales;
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
     * Ligne de suivi d'un membre pour un exercice. {@code monthly} est la mensualité, {@code due} le total de l'exercice ;
     * le payé est imputé mois par mois à partir de septembre ({@code months}). {@code paidThrough} est le dernier mois
     * entièrement payé (0 = septembre), {@code dueMonths} les mois échus non soldés.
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
            List<MonthState> months,
            Integer paidThrough,
            List<Integer> dueMonths,
            String customReason) {}

    /** Suivi d'un exercice (US4-1). */
    public record Overview(
            int fiscalYear,
            boolean amountKnown,
            Long scaleAmount,
            int graceDays,
            Map<DueStatus, Long> counts,
            long collected,
            long expected,
            long expectedToDate,
            long remainingDue,
            int memberCount,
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
        var line = line(member, fiscalYear, scales.findById(fiscalYear).orElse(null));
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
        var scale = scales.findById(fiscalYear).orElse(null);
        var active = members.findByStatusOrderBySearchKeyAsc(MemberStatus.ACTIVE);
        var yearDues = dues.findByFiscalYear(fiscalYear).stream()
                .collect(Collectors.toMap(Due::getMemberId, Function.identity()));
        var paid = paidByDue(yearDues.values().stream().map(Due::getId).toList());
        var lines = new ArrayList<Line>();
        var counts = new HashMap<DueStatus, Long>();
        for (var status : DueStatus.values()) {
            counts.put(status, 0L);
        }
        long expected = 0;
        long expectedToDate = 0;
        long remainingDue = 0;
        for (var member : active) {
            // La catégorie restreint tout le suivi (compteurs, totaux, lignes, export) ; le statut ne filtre que les
            // lignes.
            if (category != null && category != member.getCategory()) {
                continue;
            }
            var due = yearDues.get(member.getId());
            var line = line(member, due, due == null ? 0L : paid.getOrDefault(due.getId(), 0L), scale);
            counts.merge(line.status(), 1L, Long::sum);
            expected += line.due() == null ? 0 : line.due();
            expectedToDate += line.expectedToDate();
            remainingDue += line.remainingDue();
            if ((filter == null || filter == line.status()) && (category == null || category == member.getCategory())) {
                lines.add(line);
            }
        }
        // Total encaissé de l'exercice : tous les paiements non annulés, anciens membres compris (SC-002).
        long collected = paid.values().stream().mapToLong(Long::longValue).sum();
        return new Overview(
                fiscalYear,
                scale != null,
                scale == null ? null : scale.getAmount(),
                scale == null ? DEFAULT_GRACE_DAYS : scale.getGraceDays(),
                counts,
                collected,
                expected,
                expectedToDate,
                remainingDue,
                (int) counts.values().stream().mapToLong(Long::longValue).sum(),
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
                row.add(label(month));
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

    private Line line(Member member, int fiscalYear, DueScale scale) {
        var due = dues.findByMemberIdAndFiscalYear(member.getId(), fiscalYear).orElse(null);
        long paid = due == null ? 0 : paidByDue(List.of(due.getId())).getOrDefault(due.getId(), 0L);
        return line(member, due, paid, scale);
    }

    /** Calcul d'une ligne (visible pour les tests unitaires à horloge fixe). */
    Line line(Member member, Due due, long paid, DueScale scale) {
        Long monthly = due != null && due.getCustomAmount() != null
                ? due.getCustomAmount()
                : scale == null ? null : scale.getAmount();
        var reason = due == null ? null : due.getCustomReason();
        if (monthly == null) {
            return new Line(
                    member,
                    null,
                    null,
                    paid,
                    null,
                    0,
                    0,
                    DueStatus.UNKNOWN_AMOUNT,
                    java.util.Collections.nCopies(MONTHS, MonthState.UPCOMING),
                    null,
                    List.of(),
                    reason);
        }
        if (monthly == 0) {
            return new Line(
                    member,
                    0L,
                    0L,
                    paid,
                    0L,
                    0,
                    0,
                    DueStatus.EXEMPT,
                    java.util.Collections.nCopies(MONTHS, MonthState.EXEMPT),
                    null,
                    List.of(),
                    reason);
        }
        int fiscalYear = due != null ? due.getFiscalYear() : scale.getFiscalYear();
        int grace = scale == null ? DEFAULT_GRACE_DAYS : scale.getGraceDays();
        var first = new FiscalYear(fiscalYear).firstDay();
        var today = LocalDate.now(clock);
        int elapsed = 0;
        var months = new ArrayList<MonthState>(MONTHS);
        for (int i = 0; i < MONTHS; i++) {
            boolean overdue = today.isAfter(first.plusMonths(i).plusDays(grace));
            if (overdue) {
                elapsed++;
            }
            long covered = Math.max(0, Math.min(monthly, paid - i * monthly));
            months.add(
                    covered >= monthly
                            ? MonthState.PAID
                            : covered > 0 ? MonthState.PARTIAL : overdue ? MonthState.DUE : MonthState.UPCOMING);
        }
        long total = monthly * MONTHS;
        long expectedToDate = monthly * elapsed;
        long remainingDue = Math.max(0, expectedToDate - paid);
        int fullMonths = (int) Math.min(MONTHS, paid / monthly);
        var dueMonths = new ArrayList<Integer>();
        for (int i = fullMonths; i < elapsed; i++) {
            dueMonths.add(i);
        }
        DueStatus status =
                remainingDue == 0 ? DueStatus.UP_TO_DATE : paid % monthly > 0 ? DueStatus.PARTIAL : DueStatus.LATE;
        return new Line(
                member,
                monthly,
                total,
                paid,
                Math.max(0, total - paid),
                expectedToDate,
                remainingDue,
                status,
                List.copyOf(months),
                fullMonths == 0 ? null : fullMonths - 1,
                List.copyOf(dueMonths),
                reason);
    }

    private Map<UUID, Long> paidByDue(List<UUID> dueIds) {
        if (dueIds.isEmpty()) {
            return Map.of();
        }
        var list = payments.findByDueIdIn(dueIds);
        Set<UUID> cancelled = incomes.cancelled(
                list.stream().map(DuePayment::getCashTransactionId).toList());
        return list.stream()
                .filter(p -> !cancelled.contains(p.getCashTransactionId()))
                .collect(Collectors.groupingBy(DuePayment::getDueId, Collectors.summingLong(DuePayment::getAmount)));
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
