package mr.cjd.site.cards.api;

/** Ce que les cartes ont « à faire » pour le tableau de bord (SPEC 030). */
public interface CardTodoApi {

    /** Membres actifs à jour ou exonérés sans carte active pour l'exercice en cours. */
    int toGenerate();
}
