package mr.cjd.site.cashbook.web.dto;

import java.util.List;

public record TransactionPage(
        List<TransactionSummary> items, int page, int size, int total, long incomeTotal, long expenseTotal) {}
