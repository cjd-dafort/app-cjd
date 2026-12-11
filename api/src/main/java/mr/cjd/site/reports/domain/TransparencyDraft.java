package mr.cjd.site.reports.domain;

import java.util.List;
import java.util.UUID;

/**
 * Version de travail de la synthèse (colonne {@code draft}, data-model) : groupes de dépenses (1 à 8, catégories
 * distinctes), catégories « directement aux élèves », bailleurs retirés de la liste publique, textes FR et AR.
 */
public record TransparencyDraft(
        List<ExpenseGroup> expenseGroups,
        List<UUID> directCategoryIds,
        List<String> hiddenFunders,
        TransparencyTexts fr,
        TransparencyTexts ar) {}
