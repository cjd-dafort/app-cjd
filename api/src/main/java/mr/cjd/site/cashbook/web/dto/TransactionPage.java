package mr.cjd.site.cashbook.web.dto;

import java.util.List;
import java.util.Map;
import mr.cjd.site.cashbook.domain.TransactionTab;

/** {@code total} : lignes de l'onglet courant ; {@code tabs} : nombre de lignes de chaque onglet (SPEC 011.2). */
public record TransactionPage(
        List<TransactionSummary> items,
        int page,
        int size,
        int total,
        long incomeTotal,
        long expenseTotal,
        Map<TransactionTab, Integer> tabs) {}
