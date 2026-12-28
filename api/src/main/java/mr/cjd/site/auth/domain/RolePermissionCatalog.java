package mr.cjd.site.auth.domain;

import java.util.List;

/**
 * Matrice « Rôles et permissions » (SPEC 001.4, FR-001) : ce que le serveur applique réellement, vérifié route par
 * route par {@code AuthorizationsTests}. Les rôles sont fixes en V1 : la matrice se lit, elle ne s'écrit pas.
 */
public final class RolePermissionCatalog {

    public record Permission(String key, String label, boolean admin, boolean editor, boolean treasurer) {}

    private static final List<Permission> ALL = List.of(
            admin("SITE_CONTENT", "Contenu du site (actions, actualités, bureau, partenaires)", true, false),
            admin("HOME_CONTENT", "Accroche et constat de la page d’accueil", false, false),
            admin(
                    "DELETE_CONTENT",
                    "Supprimer un contenu (l’éditeur peut supprimer un brouillon d’actualité)",
                    false,
                    false),
            admin("MESSAGES", "Messages du formulaire", true, false),
            admin("CASH_ENTRY", "Caisse : saisir recettes et dépenses", false, true),
            admin("CASH_VALIDATION", "Caisse : valider une dépense", false, false),
            admin("DUES_CARDS", "Cotisations et cartes de membre", false, true),
            admin("CARD_REVOCATION", "Révoquer une carte de membre", false, false),
            admin("REPORTS", "Rapports et exports financiers", false, true),
            admin("SETTINGS", "Paramètres du site", false, false),
            admin("USERS", "Utilisateurs et rôles", false, false),
            admin("AUDIT_LOG", "Journal d’activité complet", false, false));

    private RolePermissionCatalog() {}

    /** L'administrateur a tous les droits. */
    private static Permission admin(String key, String label, boolean editor, boolean treasurer) {
        return new Permission(key, label, true, editor, treasurer);
    }

    public static List<Permission> all() {
        return ALL;
    }
}
