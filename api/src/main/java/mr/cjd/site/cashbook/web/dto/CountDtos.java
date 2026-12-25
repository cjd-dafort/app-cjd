package mr.cjd.site.cashbook.web.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** Contrôles de caisse (SPEC 013.3, contracts/closing-api.yaml). */
public final class CountDtos {

    private CountDtos() {}

    public record AccountCount(
            UUID accountId,
            String accountName,
            long balance,
            long pendingExpenses,
            boolean pendingGap,
            LastCount last) {}

    public record LastCount(Instant at, String by, long gap) {}

    public record CountInput(UUID accountId, BigDecimal countedAmount, Long theoreticalBalance) {}
}
