package mr.cjd.site.cashbook.web.dto;

import java.util.List;
import java.util.Map;
import mr.cjd.site.cashbook.domain.TransactionTab;

/** {@code total} : lignes de l'onglet courant ; {@code tabs} : nombre de lignes de chaque onglet (SPEC 011.2). {@code monthIncome}
 * et {@code monthExpense} : mêmes filtres, mois en cours seulement. */
public record TransactionPage(
        List<TransactionSummary> items,
        int page,
        int size,
        int total,
        long incomeTotal,
        long expenseTotal,
        long monthIncome,
        long monthExpense,
        Map<TransactionTab, Integer> tabs) {}
