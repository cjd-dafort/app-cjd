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
    /** Date limite proposée : 30 jours après le début de l'exercice (hypothèse de la spec, à confirmer). */
    static final int DEFAULT_DEADLINE_DAYS = 30;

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

    /** Ligne de suivi d'un membre pour un exercice. */
    public record Line(Member member, Long due, long paid, Long remaining, DueStatus status, String customReason) {}

    /** Suivi d'un exercice (US4-1). */
    public record Overview(
            int fiscalYear,
            boolean amountKnown,
            Long scaleAmount,
            LocalDate deadline,
            Map<DueStatus, Long> counts,
            long collected,
            long expected,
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

    public LocalDate defaultDeadline(int fiscalYear) {
        return new FiscalYear(fiscalYear).firstDay().plusDays(DEFAULT_DEADLINE_DAYS);
    }

    @Transactional
    public DueScale setScale(int fiscalYear, BigDecimal amount, LocalDate deadline, Integer version, UUID admin) {
        requireYear(fiscalYear);
        long value = amount(amount);
        var year = new FiscalYear(fiscalYear);
        var limit = deadline == null ? defaultDeadline(fiscalYear) : deadline;
        if (limit.isBefore(year.firstDay()) || limit.isAfter(year.lastDay())) {
            throw MemberErrors.field("deadline", "La date limite doit tomber dans l'exercice " + year.label());
        }
        var scale = scales.findById(fiscalYear).orElse(null);
        if (scale == null) {
            scale = new DueScale(fiscalYear);
        } else if (version == null || version != scale.getVersion()) {
            throw MemberErrors.stale();
        }
        scale.set(value, limit, admin, clock.instant());
        scale = scales.saveAndFlush(scale);
        events.publishEvent(new ActivityPerformed(
                admin,
                "due.scale.updated",
                TYPE,
                String.valueOf(fiscalYear),
                "Barème " + year.label() + " : " + value + " MRU",
                clock.instant()));
        return scale;
    }

    // ------------------------------------------------------------------ exceptions (US2-3)

    @Transactional
    public Due setException(UUID memberId, int fiscalYear, BigDecimal amount, String reason, UUID author) {
        requireYear(fiscalYear);
        requireMember(memberId);
        if (amount == null || amount.signum() < 0 || amount.stripTrailingZeros().scale() > 0) {
            throw MemberErrors.field("amount", "Le montant doit être un nombre entier de MRU (0 pour une exonération)");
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
                        + " MRU");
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
                                "Ce paiement dépasse le reste dû (" + remaining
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
        for (var member : active) {
            var due = yearDues.get(member.getId());
            var line = line(member, due, due == null ? 0L : paid.getOrDefault(due.getId(), 0L), scale);
            counts.merge(line.status(), 1L, Long::sum);
            expected += line.due() == null ? 0 : line.due();
            if (filter == null || filter == line.status()) {
                lines.add(line);
            }
        }
        // Total encaissé de l'exercice : tous les paiements non annulés, anciens membres compris (SC-002).
        long collected = paid.values().stream().mapToLong(Long::longValue).sum();
        return new Overview(
                fiscalYear,
                scale != null,
                scale == null ? null : scale.getAmount(),
                scale == null ? defaultDeadline(fiscalYear) : scale.getDeadline(),
                counts,
                collected,
                expected,
                lines);
    }

    /** Export CSV (US4-3) : membre, statut, montant dû, payé, reste ; inscrit au journal. */
    @Transactional
    public byte[] export(int fiscalYear, DueStatus filter, UUID author) {
        var overview = overview(fiscalYear, filter);
        var csv = new CsvWriter().line(List.of("Membre", "Statut", "Montant dû (MRU)", "Payé (MRU)", "Reste (MRU)"));
        for (var line : overview.lines()) {
            csv.line(List.of(
                    line.member().getName(),
                    label(line.status()),
                    line.due() == null ? "[MONTANT DE LA COTISATION À CONFIRMER]" : String.valueOf(line.due()),
                    String.valueOf(line.paid()),
                    line.remaining() == null ? "" : String.valueOf(line.remaining())));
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

    public static String label(DueStatus status) {
        return switch (status) {
            case UNKNOWN_AMOUNT -> "Montant à confirmer";
            case UP_TO_DATE -> "À jour";
            case PARTIAL -> "Partiel";
            case TO_PAY -> "À payer";
            case LATE -> "En retard";
        };
    }

    // ------------------------------------------------------------------ calculs

    private Line line(Member member, int fiscalYear, DueScale scale) {
        var due = dues.findByMemberIdAndFiscalYear(member.getId(), fiscalYear).orElse(null);
        long paid = due == null ? 0 : paidByDue(List.of(due.getId())).getOrDefault(due.getId(), 0L);
        return line(member, due, paid, scale);
    }

    private Line line(Member member, Due due, long paid, DueScale scale) {
        Long amountDue = due != null && due.getCustomAmount() != null
                ? due.getCustomAmount()
                : scale == null ? null : scale.getAmount();
        DueStatus status;
        Long remaining = null;
        if (amountDue == null) {
            status = DueStatus.UNKNOWN_AMOUNT;
        } else {
            remaining = Math.max(0, amountDue - paid);
            if (paid >= amountDue) {
                status = DueStatus.UP_TO_DATE;
            } else if (paid > 0) {
                status = DueStatus.PARTIAL;
            } else {
                var deadline = scale == null ? null : scale.getDeadline();
                status = deadline != null && LocalDate.now(clock).isAfter(deadline) ? DueStatus.LATE : DueStatus.TO_PAY;
            }
        }
        return new Line(member, amountDue, paid, remaining, status, due == null ? null : due.getCustomReason());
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
