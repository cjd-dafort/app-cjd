package mr.cjd.site.members.web.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.members.domain.DuePaymentService;
import mr.cjd.site.members.domain.DueScaleService;
import mr.cjd.site.members.domain.DueService;
import mr.cjd.site.members.domain.DueStatus;
import mr.cjd.site.members.domain.MemberCategory;
import mr.cjd.site.members.domain.MemberStatus;
import mr.cjd.site.members.domain.MonthState;

/** DTO des cotisations (contracts/members-api.md). */
public final class DueDtos {

    private DueDtos() {}

    public record ScaleInput(Integer graceDays, Map<MemberCategory, BigDecimal> amounts, Integer version) {}

    /** Barème : montant par catégorie (nul = à confirmer) ; {@code version} nulle s'il n'existe pas encore. */
    public record Scale(
            int fiscalYear, String label, int graceDays, Map<MemberCategory, Long> amounts, Integer version) {

        public static Scale of(DueScaleService.ScaleState s) {
            return new Scale(
                    s.fiscalYear(),
                    new mr.cjd.site.cashbook.api.FiscalYear(s.fiscalYear()).label(),
                    s.graceDays(),
                    s.amounts(),
                    s.version());
        }
    }

    public record CorrectionInput(MemberCategory category, BigDecimal amount, String reason, Integer version) {}

    public record CorrectionPreview(int members, int months, int keptMonths, int version) {

        public static CorrectionPreview of(DueScaleService.CorrectionPreview p) {
            return new CorrectionPreview(p.members(), p.months(), p.keptMonths(), p.version());
        }
    }

    public record ExceptionInput(BigDecimal amount, String reason) {}

    /** Encaissement : mois choisis (0 = septembre) et dû affiché à l'écran pour ces mois. */
    public record PaymentInput(
            List<Integer> months,
            BigDecimal amount,
            BigDecimal expectedDue,
            UUID accountId,
            LocalDate paidOn,
            String note) {

        public DuePaymentService.PaymentInput toInput() {
            return new DuePaymentService.PaymentInput(months, amount, expectedDue, accountId, paidOn, note);
        }
    }

    public record Recorded(
            UUID id,
            UUID cashTransactionId,
            String accountName,
            long amount,
            List<DueService.Part> months,
            String receiptNumber,
            Line line) {

        public static Recorded of(DuePaymentService.Recorded r) {
            return new Recorded(
                    r.id(),
                    r.cashTransactionId(),
                    r.accountName(),
                    r.amount(),
                    r.months(),
                    r.receiptNumber(),
                    Line.of(r.line()));
        }
    }

    public record CancelInput(String reason) {}

    public record Counts(long upToDate, long partial, long late, long exempt, long unknownAmount) {}

    /** Ligne du suivi : mensualité, grille des 12 mois (septembre → août), reste dû à ce jour. */
    public record Line(
            UUID memberId,
            String name,
            String phone,
            MemberCategory category,
            MemberStatus memberStatus,
            Long monthly,
            Long due,
            long paid,
            Long remaining,
            long expectedToDate,
            long remainingDue,
            DueStatus status,
            List<MonthView> months,
            Integer paidThrough,
            List<Integer> dueMonths,
            String customReason,
            Language preferredLanguage,
            long unallocated,
            String memberNumber) {

        public static Line of(DueService.Line l) {
            return new Line(
                    l.member().getId(),
                    l.member().getName(),
                    l.member().getPhone(),
                    l.member().getCategory(),
                    l.member().getStatus(),
                    l.monthly(),
                    l.due(),
                    l.paid(),
                    l.remaining(),
                    l.expectedToDate(),
                    l.remainingDue(),
                    l.status(),
                    l.months().stream()
                            .map(m -> new MonthView(m.state(), m.due(), m.paid(), m.remaining()))
                            .toList(),
                    l.paidThrough(),
                    l.dueMonths(),
                    l.customReason(),
                    l.member().getPreferredLanguage(),
                    l.unallocated(),
                    MemberNumbers.format(l.member().getMemberNumber()));
        }
    }

    /** Un mois de la grille : {@code due} nul si le montant est inconnu. */
    public record MonthView(MonthState state, Long due, long paid, long remaining) {}

    /** Barème de l'exercice : délai de paiement et montant par catégorie (nul = à confirmer). */
    public record ScaleView(int graceDays, Map<MemberCategory, Long> amounts) {}

    public record Overview(
            int fiscalYear,
            String label,
            boolean amountKnown,
            ScaleView scale,
            Counts counts,
            long collected,
            long expected,
            long expectedToDate,
            long remainingDue,
            int memberCount,
            long missingCategory,
            List<Line> lines) {

        public static Overview of(DueService.Overview o) {
            var c = o.counts();
            return new Overview(
                    o.fiscalYear(),
                    new mr.cjd.site.cashbook.api.FiscalYear(o.fiscalYear()).label(),
                    o.amountKnown(),
                    new ScaleView(o.graceDays(), o.scaleAmounts()),
                    new Counts(
                            c.get(DueStatus.UP_TO_DATE),
                            c.get(DueStatus.PARTIAL),
                            c.get(DueStatus.LATE),
                            c.get(DueStatus.EXEMPT),
                            c.get(DueStatus.UNKNOWN_AMOUNT)),
                    o.collected(),
                    o.expected(),
                    o.expectedToDate(),
                    o.remainingDue(),
                    o.memberCount(),
                    o.missingCategory(),
                    o.lines().stream().map(Line::of).toList());
        }
    }
}
