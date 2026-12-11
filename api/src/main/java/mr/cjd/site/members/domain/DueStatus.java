package mr.cjd.site.members.domain;

/** Statut calculé d'un membre pour un exercice, d'après les mois échus (FR-005, maquette « BO · Cotisations »). */
public enum DueStatus {
    /** Aucun barème ni exception : montant à confirmer, aucun retard calculé (US2-2). */
    UNKNOWN_AMOUNT,
    /** Mensualité particulière à 0 (décision du bureau). */
    EXEMPT,
    /** Rien n'est dû à ce jour. */
    UP_TO_DATE,
    /** Un reste est dû et le premier mois dû est en partie payé. */
    PARTIAL,
    /** Un reste est dû sans paiement sur le premier mois dû. */
    LATE
}
