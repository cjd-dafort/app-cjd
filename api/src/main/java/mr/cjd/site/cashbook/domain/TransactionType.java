package mr.cjd.site.cashbook.domain;

/** Type d'opération de caisse (FR-003). */
public enum TransactionType {
    INCOME,
    EXPENSE,
    TRANSFER;

    /** Sens de catégorie attendu ; aucun pour un transfert. */
    public CategoryDirection direction() {
        return switch (this) {
            case INCOME -> CategoryDirection.INCOME;
            case EXPENSE -> CategoryDirection.EXPENSE;
            case TRANSFER -> null;
        };
    }
}
