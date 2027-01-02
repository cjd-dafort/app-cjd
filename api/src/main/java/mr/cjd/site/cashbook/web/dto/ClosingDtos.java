package mr.cjd.site.cashbook.web.dto;

import java.time.Instant;
import java.time.LocalDate;

/** Clôture du mois (SPEC 013.3, contracts/closing-api.yaml) ; les mois sont au format « AAAA-MM ». */
public final class ClosingDtos {

    private ClosingDtos() {}

    public record Overview(String nextMonth, LastClosing last, boolean canClose) {}

    public record LastClosing(String month, String by, Instant at) {}

    public record Checks(
            String month,
            int pendingCount,
            int cashAccounts,
            int countedAccounts,
            LocalDate countedOn,
            int expenseCount,
            int missingReceipts,
            int duesWithoutReceipt,
            long income,
            long expense,
            long balance,
            int accountCount,
            int operationCount,
            /** Versements repris à dater, tous mois confondus : ils empêchent la clôture (SPEC 038). */
            int datesPending) {}
}
