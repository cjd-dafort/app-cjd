package mr.cjd.site.cashbook.web.dto;

import java.util.List;

public record AccountList(
        List<AccountDto> accounts,
        long total,
        int pendingCount,
        long pendingAmount,
        int fiscalYear,
        boolean canValidate,
        long validationThreshold) {}
