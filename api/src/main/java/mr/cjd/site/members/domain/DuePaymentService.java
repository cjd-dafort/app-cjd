package mr.cjd.site.members.domain;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;
import java.util.UUID;
import mr.cjd.site.cashbook.api.DueIncomes;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.cashbook.api.IncomeReceiptNumbers;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.members.api.MemberNumbers;
import mr.cjd.site.members.infra.DuePaymentMonthRepository;
import mr.cjd.site.members.infra.DuePaymentRepository;
import mr.cjd.site.members.infra.DueReceiptRepository;
import mr.cjd.site.members.infra.DueRepository;
import mr.cjd.site.members.infra.DueScaleRepository;
import mr.cjd.site.members.infra.MemberRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Encaissement de mois choisis (SPEC 022, US2) : une recette en caisse, un paiement réparti du mois le plus ancien au
 * plus récent et un reçu numéroté, ou rien. La cotisation du membre est verrouillée, puis le dû recalculé est comparé à
 * celui de l'écran : deux encaissements simultanés ne créent qu'une recette (R-05).
 */
@Service
public class DuePaymentService {

    private static final int MAX_NOTE = 500;

    private final MemberRepository members;
    private final DueRepository dues;
    private final DueScaleRepository scales;
    private final DuePaymentRepository payments;
    private final DuePaymentMonthRepository paymentMonths;
    private final DueReceiptRepository receipts;
    private final DueIncomes incomes;
    private final IncomeReceiptNumbers numbers;
    private final DueService overview;
    private final DueFreezer freezer;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    DuePaymentService(
            MemberRepository members,
            DueRepository dues,
            DueScaleRepository scales,
            DuePaymentRepository payments,
            DuePaymentMonthRepository paymentMonths,
            DueReceiptRepository receipts,
            DueIncomes incomes,
            IncomeReceiptNumbers numbers,
            DueService overview,
            DueFreezer freezer,
            ApplicationEventPublisher events,
            Clock clock) {
        this.members = members;
        this.dues = dues;
        this.scales = scales;
        this.payments = payments;
        this.paymentMonths = paymentMonths;
        this.receipts = receipts;
        this.incomes = incomes;
        this.numbers = numbers;
        this.overview = overview;
        this.freezer = freezer;
        this.events = events;
        this.clock = clock;
    }

    /** Saisie de l'écran ; {@code expectedDue} est le dû des mois choisis tel qu'il était affiché. */
    public record PaymentInput(
            List<Integer> months,
            BigDecimal amount,
            BigDecimal expectedDue,
            UUID accountId,
            LocalDate paidOn,
            String note) {}

    /** Encaissement confirmé : mois couverts avec leur part, numéro du reçu, situation à jour. */
    public record Recorded(
            UUID id,
            UUID cashTransactionId,
            String accountName,
            long amount,
            List<DueService.Part> months,
            String receiptNumber,
            DueService.Line line) {}

    @Transactional
    public Recorded pay(UUID memberId, int fiscalYear, PaymentInput input, UUID author) {
        DueService.requireYear(fiscalYear);
        var months = months(input.months());
        long amount = amount(input.amount());
        if (input.expectedDue() == null) {
            throw MemberErrors.field("expectedDue", "Rechargez la page : le montant dû affiché est absent");
        }
        if (input.accountId() == null) {
            throw MemberErrors.field("accountId", "Choisissez le compte de trésorerie");
        }
        if (input.paidOn() == null) {
            throw MemberErrors.field("paidOn", "Indiquez la date du paiement");
        }
        if (input.paidOn().isAfter(LocalDate.now(clock))) {
            throw MemberErrors.field("paidOn", "La date ne peut pas être dans le futur");
        }
        if (FiscalYear.of(input.paidOn()).start() < 2000) {
            throw MemberErrors.field("paidOn", "La date du paiement est trop ancienne");
        }
        var note = MemberService.clean("note", input.note(), MAX_NOTE);

        // Verrous d'abord, lecture ensuite : la fiche lue est celle d'après la transaction concurrente.
        scales.findForShare(fiscalYear);
        members.lockForShare(memberId).orElseThrow(() -> MemberErrors.notFound("Membre"));
        dues.createIfMissing(memberId, fiscalYear);
        var due = dues.findForUpdate(memberId, fiscalYear).orElseThrow();
        var member = members.findById(memberId).orElseThrow();
        if (member.isAnonymized()) {
            throw MemberErrors.conflict("ANONYMIZED", "Ce membre a été anonymisé : aucun paiement possible.");
        }

        freezer.settlePayments(member, fiscalYear);
        var line = overview.line(member, fiscalYear);
        long owed = owed(line, months);
        if (input.expectedDue().compareTo(BigDecimal.valueOf(owed)) != 0) {
            throw new DuesChangedException(line);
        }
        if (amount > owed) {
            throw MemberErrors.field(
                            "amount",
                            "Le montant dépasse le dû (" + owed
                                    + " MRU). Ajoutez un mois payé d’avance ou corrigez le montant.")
                    .with("code", "ABOVE_DUE");
        }

        // Libellé sans donnée personnelle : la caisse garde l'opération même si le membre est anonymisé (FR-007).
        var label = "Cotisation " + new FiscalYear(fiscalYear).label();
        var transaction = incomes.record(input.accountId(), input.paidOn(), amount, label, author);
        var payment = new DuePayment(due.getId(), transaction, amount, input.paidOn(), author, clock.instant());
        payment.setNote(note);
        payment = payments.saveAndFlush(payment);
        var parts = split(line, months, amount);
        for (var part : parts) {
            paymentMonths.save(new DuePaymentMonth(payment.getId(), part.month(), part.amount()));
        }
        paymentMonths.flush();
        freezer.settlePayments(member, fiscalYear);

        // En dernier : la série reste verrouillée le moins longtemps possible.
        int receiptYear = FiscalYear.of(input.paidOn()).start();
        var receipt = receipts.saveAndFlush(
                new DueReceipt(payment.getId(), receiptYear, numbers.next(receiptYear), clock.instant()));
        log(
                author,
                "due.payment.recorded",
                memberId,
                "Paiement de cotisation " + new FiscalYear(fiscalYear).label() + " : " + amount + " MRU, reçu "
                        + receipt.label(),
                ActivityChange.money(amount) + " · reçu " + receipt.label());
        return new Recorded(
                payment.getId(),
                transaction,
                incomes.accountName(transaction),
                amount,
                parts,
                receipt.label(),
                overview.line(member, fiscalYear));
    }

    /** Annulation d'un paiement (administrateur) : contre-passation en caisse ; le reçu reste, marqué « Annulé ». */
    @Transactional
    public void cancel(UUID paymentId, String reason, UUID admin) {
        var payment = payments.findById(paymentId).orElseThrow(() -> MemberErrors.notFound("Paiement"));
        var due = dues.findForUpdate(payment.getDueId()).orElseThrow();
        if (!incomes.cancelled(List.of(payment.getCashTransactionId())).isEmpty()) {
            throw MemberErrors.conflict("ALREADY_CANCELLED", "Ce paiement est déjà annulé.");
        }
        incomes.cancel(payment.getCashTransactionId(), reason, admin);
        log(
                admin,
                "due.payment.cancelled",
                due.getMemberId(),
                "Paiement de cotisation annulé : " + payment.getAmount() + " MRU",
                ActivityChange.money(payment.getAmount()));
    }

    /** Dû total des mois choisis ; refuse un mois qui ne peut pas être encaissé. */
    private static long owed(DueService.Line line, List<Integer> months) {
        if (line.status() == DueStatus.EXEMPT) {
            throw MemberErrors.conflict("EXEMPT", "Ce membre est exempté de cotisation pour cet exercice.");
        }
        long owed = 0;
        boolean settled = false;
        for (int index : months) {
            var month = line.months().get(index);
            var name = DueService.MONTH_LABELS.get(index);
            if (month.state() == MonthState.NOT_OWED) {
                throw MemberErrors.conflict("NOT_OWED", "Ce membre ne doit pas le mois de " + name + ".");
            }
            if (month.state() == MonthState.EXEMPT) {
                throw MemberErrors.conflict("EXEMPT", "Le mois de " + name + " est exempté.");
            }
            if (month.due() == null) {
                throw MemberErrors.conflict(
                        "AMOUNT_UNKNOWN",
                        "Le montant de la cotisation reste à confirmer : complétez la catégorie du membre ou le barème.");
            }
            settled |= month.state() == MonthState.PAID;
            owed += month.remaining();
        }
        if (settled) {
            throw new DuesChangedException(line);
        }
        return owed;
    }

    /** Du mois choisi le plus ancien au plus récent ; un mois que le montant n'atteint pas n'a pas de part. */
    private static List<DueService.Part> split(DueService.Line line, List<Integer> months, long amount) {
        var parts = new ArrayList<DueService.Part>();
        long left = amount;
        for (int index : months) {
            long take = Math.min(left, line.months().get(index).remaining());
            if (take == 0) {
                break;
            }
            parts.add(new DueService.Part(index, take));
            left -= take;
        }
        return List.copyOf(parts);
    }

    private static List<Integer> months(List<Integer> input) {
        if (input == null) {
            // Page du backoffice restée en cache : elle envoie encore l'ancien contrat, sans mois.
            throw MemberErrors.field("months", "Rechargez la page : elle vient d'être mise à jour");
        }
        if (input.isEmpty()) {
            throw MemberErrors.field("months", "Choisissez au moins un mois");
        }
        var months = new TreeSet<Integer>();
        for (var month : input) {
            if (month == null || month < 0 || month >= DueCalculator.MONTHS) {
                throw MemberErrors.field("months", "Mois inconnu");
            }
            months.add(month);
        }
        return List.copyOf(months);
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

    private void log(UUID author, String action, UUID memberId, String label, String detail) {
        var number = members.findById(memberId).map(Member::getMemberNumber).orElse(null);
        events.publishEvent(
                new ActivityPerformed(author, action, MemberService.TYPE, memberId.toString(), label, clock.instant())
                        .withDetail(MemberNumbers.orUnnamed(number) + " · " + detail));
    }
}
