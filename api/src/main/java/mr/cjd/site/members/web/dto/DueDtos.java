package mr.cjd.site.members.web.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.members.domain.DueService;
import mr.cjd.site.members.domain.DueStatus;
import mr.cjd.site.members.domain.MemberCategory;
import mr.cjd.site.members.domain.MemberStatus;
import mr.cjd.site.members.domain.MonthState;

/** DTO des cotisations (contracts/members-api.md). */
public final class DueDtos {

    private DueDtos() {}

    public record ScaleInput(BigDecimal amount, Integer graceDays, Integer version) {}

    /** Barème : {@code amount} est la mensualité en MRU. */
    public record Scale(int fiscalYear, String label, long amount, int graceDays, int version) {}

    public record ExceptionInput(BigDecimal amount, String reason) {}

    public record PaymentInput(
            BigDecimal amount, LocalDate paidOn, UUID accountId, DueService.Overpayment overpayment) {

        public DueService.PaymentInput toInput() {
            return new DueService.PaymentInput(amount, paidOn, accountId, overpayment);
        }
    }

    public record Recorded(UUID id, int fiscalYear, long amount, UUID cashTransactionId) {}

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
            List<MonthState> months,
            Integer paidThrough,
            List<Integer> dueMonths,
            String customReason) {}

    public record Overview(
            int fiscalYear,
            String label,
            boolean amountKnown,
            Long scaleAmount,
            int graceDays,
            Counts counts,
            long collected,
            long expected,
            long expectedToDate,
            long remainingDue,
            int memberCount,
            List<Line> lines) {

        public static Overview of(DueService.Overview o) {
            var c = o.counts();
            return new Overview(
                    o.fiscalYear(),
                    new mr.cjd.site.cashbook.api.FiscalYear(o.fiscalYear()).label(),
                    o.amountKnown(),
                    o.scaleAmount(),
                    o.graceDays(),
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
                    o.lines().stream()
                            .map(l -> new Line(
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
                                    l.months(),
                                    l.paidThrough(),
                                    l.dueMonths(),
                                    l.customReason()))
                            .toList());
        }
    }
}
