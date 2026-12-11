package mr.cjd.site.members.domain;

/** État d'un mois de l'exercice dans la grille des cotisations (maquette « BO · Cotisations »). */
public enum MonthState {
    PAID,
    PARTIAL,
    DUE,
    UPCOMING,
    EXEMPT
}
