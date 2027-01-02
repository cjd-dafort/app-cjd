package mr.cjd.site.cashbook.api;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Chiffres de la caisse pour les rapports (SPEC 015, research R-02). Règle de comptage (R-03) : une recette ou une
 * dépense compte si elle est validée et n'est pas une contre-passation ; une originale annulée et sa contre-passation
 * sont donc toutes deux exclues, ce qui les neutralise. Les transferts ne sont ni des recettes ni des dépenses ; ils
 * comptent seulement dans les entrées et sorties de chaque compte. Les soldes suivent la règle de l'écran Caisse.
 */
public interface CashFigures {

    /** Identifiant fixe de la catégorie « Don » (V013) : un renommage ne le change pas (research R-08). */
    UUID DONATION_CATEGORY = UUID.fromString("00000000-0000-7013-8000-000000000001");

    /** Identifiant fixe de la catégorie de recettes « Autre » (V013). */
    UUID OTHER_INCOME_CATEGORY = UUID.fromString("00000000-0000-7013-8000-000000000004");

    record CategoryAmount(UUID categoryId, String nameFr, String nameAr, long amount) {}

    /** Mois au format {@code 2025-09}. */
    record MonthAmounts(String month, long income, long expense) {}

    /** Entrées et sorties comprennent les transferts. */
    record AccountYear(String name, boolean active, long opening, long inflow, long outflow, long closing) {}

    /** Versements repris datés provisoirement (SPEC 038) : comptés dans les totaux, mais peut-être au mauvais mois. */
    record PendingDates(int count, long amount) {}

    record YearFigures(
            FiscalYear year,
            LocalDate availableOn,
            long income,
            long expense,
            List<CategoryAmount> incomeByCategory,
            List<CategoryAmount> expenseByCategory,
            List<MonthAmounts> monthly,
            List<AccountYear> accounts,
            int pendingExpenses,
            int transactionCount,
            long transfers,
            PendingDates pendingDates) {

        public long result() {
            return income - expense;
        }

        /**
         * {@code transfers} : montant cumulé des transferts (et de leurs contre-passations) de la période ; chacun figure
         * une fois en entrée et une fois en sortie des comptes, on le retire pour les totaux « hors transferts ».
         */
        public long inflowWithoutTransfers() {
            return accounts.stream().mapToLong(AccountYear::inflow).sum() - transfers;
        }

        public long outflowWithoutTransfers() {
            return accounts.stream().mapToLong(AccountYear::outflow).sum() - transfers;
        }

        /** Somme des soldes de tous les comptes à la date {@link #availableOn()}. */
        public long available() {
            return accounts.stream().mapToLong(AccountYear::closing).sum();
        }
    }

    /** Ligne d'opération pour le rapport d'un bailleur ; {@code counted} applique la règle de comptage ;
     * {@code datePending} : date provisoire d'un versement repris (SPEC 038). */
    record TransactionLine(
            UUID id,
            LocalDate date,
            String type,
            long amount,
            UUID categoryId,
            String categoryFr,
            String label,
            String status,
            boolean reversal,
            boolean counted,
            UUID receiptId,
            String receiptContentType,
            boolean datePending) {}

    /**
     * Critères des opérations rattachables à une subvention (SPEC 015.1, R-03). {@code text} : dans le libellé, sans
     * casse ni accents ; {@code type} : {@code INCOME} ou {@code EXPENSE} ; {@code from} et {@code to} vont ensemble.
     * Un critère {@code null} ne filtre pas. {@code excluded} : opérations déjà rattachées, inconnues de la caisse.
     */
    record AllocatableSearch(
            String text, String type, LocalDate from, LocalDate to, Collection<UUID> excluded, int limit) {}

    /** {@code total} : nombre trouvé, avant la limite. */
    record AllocatableLines(int total, List<TransactionLine> lines) {}

    record Category(UUID id, String nameFr, String nameAr, boolean active) {}

    /**
     * Chiffres d'un exercice. Pour l'exercice en cours, la date de fin retenue est aujourd'hui (mouvements datés après
     * aujourd'hui exclus, ce qui ne peut pas arriver : la caisse refuse les dates futures).
     */
    YearFigures year(FiscalYear year, LocalDate today);

    /** Les opérations demandées qui existent, dans l'ordre des dates, puis d'enregistrement. */
    List<TransactionLine> transactions(Collection<UUID> ids);

    /**
     * Verrouille les opérations jusqu'à la fin de la transaction : ni rejet, ni annulation, ni autre rattachement
     * entre la vérification et l'écriture. Toujours dans le même ordre, pour que deux lots ne se bloquent pas.
     */
    void lock(Collection<UUID> ids);

    /** Une opération existante, ou vide. */
    Optional<TransactionLine> transaction(UUID id);

    /** Recettes et dépenses validées ou à valider, hors contre-passations, les plus récentes d'abord. */
    AllocatableLines allocatable(AllocatableSearch search);

    /** Catégories de dépenses, actives ou non, dans l'ordre des noms. */
    List<Category> expenseCategories();

    /** Catégorie de recettes « Autre », avec ses intitulés actuels ; vide si elle a été supprimée. */
    Optional<Category> otherIncomeCategory();

    /** Recettes validées non annulées de la catégorie « Don » datées de l'exercice. */
    int donationCount(FiscalYear year, LocalDate today);

    /** Exercices ayant au moins une opération, du plus récent au plus ancien. */
    List<FiscalYear> years();
}
