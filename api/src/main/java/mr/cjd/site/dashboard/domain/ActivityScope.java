package mr.cjd.site.dashboard.domain;

/**
 * Portée du fil d'activité selon le rôle (SPEC 011, FR-006, research R-05). Les types financiers ({@code CASH_*},
 * {@code DUE*}, {@code MEMBER}) contiennent montants et noms de membres. La portée éditoriale est une <b>liste
 * explicite</b> des écrans ouverts à l'éditeur : un type nouveau ou inconnu (administration, paramètres…) n'est
 * visible que de l'administrateur tant qu'il n'y est pas ajouté. Les connexions ne sont pas une activité de l'équipe.
 */
public enum ActivityScope {
    /** Administrateur : tout, sauf les connexions. */
    ALL,
    /** Éditeur : l'activité éditoriale seulement. */
    EDITORIAL,
    /** Trésorier : l'activité financière seulement. */
    FINANCE;

    /** Condition SQL sur la table {@code audit_log} (aucune donnée de l'appelant : pas de paramètre). */
    public static final String FINANCE_SQL =
            "(content_type LIKE 'CASH\\_%' OR content_type LIKE 'DUE%' OR content_type = 'MEMBER')";

    /** Écrans ouverts à l'éditeur : accroche, constat (SPEC 032), actions, actualités, qui sommes-nous, bureau et partenaires, médias, messages. */
    static final String EDITORIAL_SQL =
            "content_type IN ('HERO', 'FINDINGS', 'ACTION', 'NEWS', 'ABOUT', 'BOARD_MEMBER', 'PARTNER',"
                    + " 'AUDIENCE', 'MEDIA', 'MESSAGE')";

    public static ActivityScope of(Viewer viewer) {
        return switch (viewer.role()) {
            case ADMIN -> ALL;
            case EDITOR -> EDITORIAL;
            case TREASURER -> FINANCE;
        };
    }

    public String sql() {
        return switch (this) {
            case ALL -> "action <> 'LOGIN'";
            case EDITORIAL -> EDITORIAL_SQL;
            case FINANCE -> FINANCE_SQL;
        };
    }
}
