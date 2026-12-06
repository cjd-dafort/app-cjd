package mr.cjd.site.members.domain;

/** Statut calculé d'une cotisation pour un exercice (FR-005, data-model.md). */
public enum DueStatus {
    /** Aucun barème ni exception : montant à confirmer, aucun retard calculé (US2-2). */
    UNKNOWN_AMOUNT,
    UP_TO_DATE,
    PARTIAL,
    TO_PAY,
    LATE
}
