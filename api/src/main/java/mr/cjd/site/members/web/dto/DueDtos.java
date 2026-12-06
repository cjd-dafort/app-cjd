package mr.cjd.site.members.web.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.members.domain.DueService;
import mr.cjd.site.members.domain.DueStatus;
import mr.cjd.site.members.domain.MemberStatus;

/** DTO des cotisations (contracts/members-api.md). */
public final class DueDtos {

    private DueDtos() {}

    public record ScaleInput(BigDecimal amount, LocalDate deadline, Integer version) {}

    public record Scale(int fiscalYear, String label, long amount, LocalDate deadline, int version) {}

    public record ExceptionInput(BigDecimal amount, String reason) {}

    public record PaymentInput(
            BigDecimal amount, LocalDate paidOn, UUID accountId, DueService.Overpayment overpayment) {

        public DueService.PaymentInput toInput() {
            return new DueService.PaymentInput(amount, paidOn, accountId, overpayment);
        }
    }

    public record Recorded(UUID id, int fiscalYear, long amount, UUID cashTransactionId) {}

    public record CancelInput(String reason) {}

    public record Counts(long upToDate, long partial, long toPay, long late, long unknownAmount) {}

    public record Line(
            UUID memberId,
            String name,
            String phone,
            MemberStatus memberStatus,
            Long due,
            long paid,
            Long remaining,
            DueStatus status,
            String customReason) {}

    public record Overview(
            int fiscalYear,
            String label,
            boolean amountKnown,
            Long scaleAmount,
            LocalDate deadline,
            Counts counts,
            long collected,
            long expected,
            List<Line> lines) {

        public static Overview of(DueService.Overview o) {
            var c = o.counts();
            return new Overview(
                    o.fiscalYear(),
                    new mr.cjd.site.cashbook.api.FiscalYear(o.fiscalYear()).label(),
                    o.amountKnown(),
                    o.scaleAmount(),
                    o.deadline(),
                    new Counts(
                            c.get(DueStatus.UP_TO_DATE),
                            c.get(DueStatus.PARTIAL),
                            c.get(DueStatus.TO_PAY),
                            c.get(DueStatus.LATE),
                            c.get(DueStatus.UNKNOWN_AMOUNT)),
                    o.collected(),
                    o.expected(),
                    o.lines().stream()
                            .map(l -> new Line(
                                    l.member().getId(),
                                    l.member().getName(),
                                    l.member().getPhone(),
                                    l.member().getStatus(),
                                    l.due(),
                                    l.paid(),
                                    l.remaining(),
                                    l.status(),
                                    l.customReason()))
                            .toList());
        }
    }
}
