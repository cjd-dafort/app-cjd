package mr.cjd.site.members.domain;

/** Origine du montant d'un mois figé (data-model : {@code due_month.origin}). */
public enum DueOrigin {
    /** Montant de la catégorie dans le barème de l'exercice. */
    SCALE,
    /** Mensualité particulière motivée du membre. */
    CUSTOM,
    /** Mois exempté : le reste n'est plus dû. */
    EXEMPT
}
