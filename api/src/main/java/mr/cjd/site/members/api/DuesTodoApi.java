package mr.cjd.site.members.api;

/** Ce que les cotisations ont « à faire » pour le tableau de bord (SPEC 011, FR-001). */
public interface DuesTodoApi {

    /** Membres « En retard » sur l'exercice courant ({@code fiscalYear} : « 2026-2027 »). */
    record LateDues(int count, String fiscalYear) {}

    LateDues lateDues();
}
