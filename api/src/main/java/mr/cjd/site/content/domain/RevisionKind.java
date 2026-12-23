package mr.cjd.site.content.domain;

/** Opération qui a créé une version d'une action (SPEC 006.2, data-model). */
public enum RevisionKind {
    /** Création de l'action. */
    CREATED,
    /** Enregistrement qui a modifié la version de travail. */
    SAVED,
    /** Publication : instantané du contenu mis en ligne. */
    PUBLISHED,
    /** Restauration d'une ancienne version dans la version de travail. */
    RESTORED
}
