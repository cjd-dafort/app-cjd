package mr.cjd.site.members.api;

/** Ce que les cotisations ont « à faire » pour le tableau de bord (SPEC 011, FR-001). */
public interface DuesTodoApi {

    /** Membres « En retard » sur l'exercice courant ({@code fiscalYear} : « 2026-2027 ») et leur reste dû. */
    record LateDues(int count, String fiscalYear, long amount) {}

    LateDues lateDues();

    /** Membres à relancer, en retard ou partiels : ceux de l'écran des relances (SPEC 030, R-04). */
    LateDues duesToRemind();
}
