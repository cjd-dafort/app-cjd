package mr.cjd.site.members.domain;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.cashbook.api.DueIncomes;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.CsvWriter;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.members.infra.DuePaymentMonthRepository;
import mr.cjd.site.members.infra.DuePaymentRepository;
import mr.cjd.site.members.infra.DueReceiptRepository;
import mr.cjd.site.members.infra.DueRepository;
import mr.cjd.site.members.infra.MemberRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Suivi, export, historique et mensualité particulière. Le statut est calculé à la lecture : le payé est la somme des
 * paiements dont l'opération de caisse n'est pas annulée. Encaissement : {@link DuePaymentService} ; barème :
 * {@link DueScaleService}.
 */
@Service
public class DueService {

    static final String TYPE = "DUE";

    private final MemberRepository members;
    private final DueRepository dues;
    private final DuePaymentRepository payments;
    private final DuePaymentMonthRepository paymentMonths;
    private final DueReceiptRepository receipts;
    private final DueIncomes incomes;
    private final DueLoader loader;
    private final DueFreezer freezer;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    DueService(
            MemberRepository members,
            DueRepository dues,
            DuePaymentRepository payments,
            DuePaymentMonthRepository paymentMonths,
            DueReceiptRepository receipts,
            DueIncomes incomes,
            DueLoader loader,
            DueFreezer freezer,
            ApplicationEventPublisher events,
            Clock clock) {
        this.members = members;
        this.dues = dues;
        this.payments = payments;
        this.paymentMonths = paymentMonths;
        this.receipts = receipts;
        this.incomes = incomes;
        this.loader = loader;
        this.freezer = freezer;
        this.events = events;
        this.clock = clock;
    }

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

    /** Paiement tel que l'historique le montre (US5) ; {@code receiptNumber} nul avant la SPEC 022. */
    public record PaymentView(
            UUID id,
            int fiscalYear,
            long amount,
            LocalDate paidOn,
            UUID cashTransactionId,
            boolean cancelled,
            List<Part> months,
            String receiptNumber,
            String note,
            long unallocated,
            /** Versement repris dont la date affichée est provisoire (SPEC 038). */
            boolean datePending) {}

    /** Part d'un paiement imputée à un mois (0 = septembre). */
    public record Part(int month, long amount) {}

    public int currentYear() {
        return FiscalYear.of(LocalDate.now(clock)).start();
    }

    // ------------------------------------------------------------------ exceptions (US2-3)

    @Transactional
    public Due setException(UUID memberId, int fiscalYear, BigDecimal amount, String reason, UUID author) {
        requireYear(fiscalYear);
        freezer.lockForChange(memberId);
        if (amount != null && amount.signum() == 0) {
            throw MemberErrors.field(
                    "amount", "Pour ne rien faire payer à ce membre, cochez « Exempté » sur sa fiche, avec un motif");
        }
        if (amount == null || amount.signum() < 0 || amount.stripTrailingZeros().scale() > 0) {
            throw MemberErrors.field("amount", MemberErrors.AMOUNT);
        }
        if (amount.compareTo(BigDecimal.valueOf(Integer.MAX_VALUE)) > 0) {
            throw MemberErrors.field("amount", "Ce montant est trop élevé");
        }
        var motive = MemberService.clean("reason", reason, 500);
        if (motive == null) {
            throw MemberErrors.field("reason", "Indiquez le motif de la mensualité particulière");
        }
        var member = requireChangeableMember(memberId);
        freezer.beforeMemberChange(member, fiscalYear);
        var due = dueOf(memberId, fiscalYear);
        freezer.releaseLegacyExemption(due, 0);
        var previous = due.getCustomAmount();
        var previousReason = due.getCustomReason();
        due.setException(amount.longValueExact(), motive);
        dues.flush();
        log(
                author,
                "due.exception.set",
                memberId,
                "Cotisation particulière " + new FiscalYear(fiscalYear).label() + " : " + amount.longValueExact()
                        + " MRU par mois",
                fiscalYear,
                ActivityChange.collect()
                        .value("cotisation mensuelle", scaleOr(previous), scaleOr(amount.longValueExact()))
                        .masked("motif", previousReason, motive)
                        .list());
        return due;
    }

    @Transactional
    public void clearException(UUID memberId, int fiscalYear, UUID author) {
        freezer.lockForChange(memberId);
        dues.findByMemberIdAndFiscalYear(memberId, fiscalYear).ifPresent(due -> {
            freezer.beforeMemberChange(requireChangeableMember(memberId), fiscalYear);
            freezer.releaseLegacyExemption(due, 0);
            var previous = due.getCustomAmount();
            due.clearException();
            dues.flush();
            log(
                    author,
                    "due.exception.cleared",
                    memberId,
                    "Retour au barème " + new FiscalYear(fiscalYear).label(),
                    fiscalYear,
                    ActivityChange.collect()
                            .value("cotisation mensuelle", scaleOr(previous), scaleOr(null))
                            .list());
        });
    }

    private Member requireChangeableMember(UUID memberId) {
        var member = requireMember(memberId);
        if (member.isAnonymized()) {
            throw MemberErrors.conflict("ANONYMIZED", "Ce membre a été anonymisé : sa cotisation ne change plus.");
        }
        return member;
    }

    // ------------------------------------------------------------------ suivi (US4) et historique (US5)

    @Transactional(readOnly = true)
    public Overview overview(int fiscalYear, DueStatus filter) {
        return overview(fiscalYear, filter, null);
    }

    @Transactional(readOnly = true)
    public Overview overview(int fiscalYear, DueStatus filter, MemberCategory category) {
        requireYear(fiscalYear);
        var data = loader.load(fiscalYear, dues.findByFiscalYear(fiscalYear));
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
                .mapToLong(DueLoader.ActivePayment::amount)
                .sum();
        var amounts = new java.util.LinkedHashMap<MemberCategory, Long>();
        for (var c : MemberCategory.values()) {
            amounts.put(c, data.amounts().get(c));
        }
        return new Overview(
                fiscalYear,
                data.scale() != null,
                amounts,
                data.scale() == null
                        ? DueCalculator.DEFAULT_GRACE_DAYS
                        : data.scale().getGraceDays(),
                counts,
                collected,
                expected,
                expectedToDate,
                remainingDue,
                (int) counts.values().stream().mapToLong(Long::longValue).sum(),
                missingCategory,
                lines);
    }

    /** Ligne de suivi d'un membre pour un exercice, ancien membre compris (page Encaisser, fiche). */
    @Transactional(readOnly = true)
    public Line memberLine(UUID memberId, int fiscalYear) {
        requireYear(fiscalYear);
        return line(requireMember(memberId), fiscalYear);
    }

    /** Export CSV (US4-3) : membre, statut, montant dû, payé, reste ; inscrit au journal. */
    @Transactional
    public byte[] export(int fiscalYear, DueStatus filter, UUID author) {
        return export(fiscalYear, filter, null, author);
    }

    @Transactional
    public byte[] export(int fiscalYear, DueStatus filter, MemberCategory category, UUID author) {
        return export(fiscalYear, filter, category, false, author);
    }

    /** {@code behind} : seuls les membres en retard ou partiellement à jour (onglet de l'écran, SPEC 014.5). */
    @Transactional
    public byte[] export(int fiscalYear, DueStatus filter, MemberCategory category, boolean behind, UUID author) {
        var lines = overview(fiscalYear, filter, category).lines().stream()
                .filter(line -> !behind || line.status() == DueStatus.LATE || line.status() == DueStatus.PARTIAL)
                .toList();
        return csv(fiscalYear, lines, author);
    }

    /**
     * Export des lignes affichées à l'écran, dans leur ordre : la sélection, sinon tout le résultat filtré (SPEC 011.2) ;
     * {@code ids} absent : toutes les lignes de l'exercice.
     */
    @Transactional
    public byte[] export(int fiscalYear, List<UUID> ids, UUID author) {
        var lines = overview(fiscalYear, null, null).lines();
        if (ids != null) {
            var byId = lines.stream()
                    .collect(Collectors.toMap(line -> line.member().getId(), line -> line));
            lines = ids.stream().map(byId::get).filter(Objects::nonNull).toList();
        }
        return csv(fiscalYear, lines, author);
    }

    private byte[] csv(int fiscalYear, List<Line> lines, UUID author) {
        var header = new ArrayList<>(List.of("Membre", "Catégorie", "Statut", "Mensualité (MRU)"));
        header.addAll(MONTH_LABELS);
        header.addAll(List.of("Payé (MRU)", "Reste dû à ce jour (MRU)"));
        var csv = new CsvWriter().line(header);
        for (var line : lines) {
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
                        "Export CSV des cotisations " + new FiscalYear(fiscalYear).label() + " : " + lines.size()
                                + " membre(s)",
                        clock.instant())
                .withDetail("Exercice " + new FiscalYear(fiscalYear).label() + " · " + lines.size()
                        + (lines.size() > 1 ? " membres" : " membre")));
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
        var awaitingDate = incomes.awaitingDate(
                list.stream().map(DuePayment::getCashTransactionId).toList());
        var ids = list.stream().map(DuePayment::getId).toList();
        var parts = paymentMonths.findByPaymentIdIn(ids).stream()
                .sorted(Comparator.comparingInt(DuePaymentMonth::getMonth))
                .collect(Collectors.groupingBy(
                        DuePaymentMonth::getPaymentId,
                        Collectors.mapping(m -> new Part(m.getMonth(), m.getAmount()), Collectors.toList())));
        var numbers = receipts.findByPaymentIdIn(ids).stream()
                .collect(Collectors.toMap(DueReceipt::getPaymentId, DueReceipt::label));
        return list.stream()
                .map(p -> {
                    var months = parts.getOrDefault(p.getId(), List.of());
                    return new PaymentView(
                            p.getId(),
                            years.get(p.getDueId()),
                            p.getAmount(),
                            p.getPaidOn(),
                            p.getCashTransactionId(),
                            cancelled.contains(p.getCashTransactionId()),
                            months,
                            numbers.get(p.getId()),
                            p.getNote(),
                            p.getAmount()
                                    - months.stream().mapToLong(Part::amount).sum(),
                            awaitingDate.contains(p.getCashTransactionId()));
                })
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

    /** Ligne de suivi d'un membre dans les données d'un exercice. */
    Line line(Member member, DueLoader.YearData data) {
        var due = data.dues().get(member.getId());
        long paid = due == null
                ? 0
                : data.payments().getOrDefault(due.getId(), List.of()).stream()
                        .mapToLong(DueLoader.ActivePayment::amount)
                        .sum();
        var result = DueCalculator.compute(loader.input(member, data, LocalDate.now(clock), true, true));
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
        return line(member, loader.load(fiscalYear, due));
    }

    private Due dueOf(UUID memberId, int fiscalYear) {
        return dues.findByMemberIdAndFiscalYear(memberId, fiscalYear)
                .orElseGet(() -> dues.saveAndFlush(new Due(memberId, fiscalYear)));
    }

    private Member requireMember(UUID id) {
        return members.findById(id).orElseThrow(() -> MemberErrors.notFound("Membre"));
    }

    static void requireYear(int fiscalYear) {
        if (fiscalYear < 2000 || fiscalYear > 2100) {
            throw MemberErrors.field("fiscalYear", "Exercice hors plage");
        }
    }

    private void log(
            UUID author, String action, UUID memberId, String label, int fiscalYear, List<ActivityChange> changes) {
        var number = members.findById(memberId).map(Member::getMemberNumber).orElse(null);
        events.publishEvent(
                new ActivityPerformed(author, action, MemberService.TYPE, memberId.toString(), label, clock.instant())
                        .withDetail(MemberNumbers.orUnnamed(number) + " · " + new FiscalYear(fiscalYear).label())
                        .withChanges(changes));
    }

    private static String scaleOr(Long customAmount) {
        return customAmount == null ? "barème" : ActivityChange.money(customAmount);
    }
}
