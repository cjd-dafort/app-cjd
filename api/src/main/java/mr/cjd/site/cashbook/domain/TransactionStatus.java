package mr.cjd.site.cashbook.domain;

/** Statut d'une opération : seule une dépense passe par « À valider » (FR-014). */
public enum TransactionStatus {
    PENDING,
    VALIDATED,
    REJECTED,
    CANCELLED
}
