package mr.cjd.site.dashboard.domain;

/**
 * Portée du fil d'activité selon le rôle (SPEC 011, FR-006, research R-05). Les types de contenu financiers
 * ({@code CASH_*}, {@code MEMBER}, {@code DUE}) contiennent montants et noms de membres ; l'administration
 * ({@code USER}, {@code setting}) reste à l'administrateur. Les connexions ne sont pas une activité de l'équipe.
 */
public enum ActivityScope {
    /** Administrateur : tout, sauf les connexions. */
    ALL,
    /** Éditeur : l'activité éditoriale seulement. */
    EDITORIAL,
    /** Trésorier : l'activité financière seulement. */
    FINANCE;

    /** Condition SQL sur la table {@code audit_log} (aucune donnée de l'appelant : pas de paramètre). */
    public static final String FINANCE_SQL = "(content_type LIKE 'CASH\\_%' OR content_type IN ('MEMBER', 'DUE'))";

    static final String ADMINISTRATION_SQL = "content_type IN ('USER', 'setting')";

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
            case EDITORIAL -> "action <> 'LOGIN' AND NOT " + FINANCE_SQL + " AND NOT " + ADMINISTRATION_SQL;
            case FINANCE -> FINANCE_SQL;
        };
    }
}
