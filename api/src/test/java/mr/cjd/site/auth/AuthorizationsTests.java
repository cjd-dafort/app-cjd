package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.domain.RolePermissionCatalog;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/** Droits par rôle : US3.2, SC-002 (401 sans session partout) et SC-003 (rien de réservé pour un éditeur). */
class AuthorizationsTests extends AuthIntegrationTest {

    /**
     * Routes `/api/admin/**` qu'un éditeur peut atteindre ({id} = un identifiant). Une spec qui ouvre une route aux
     * éditeurs l'ajoute ici, volontairement. SPEC 003 : les médias sont ouverts aux éditeurs (FR-012).
     */
    private static final List<String> ROUTES_OPEN_TO_EDITORS = List.of(
            // SPEC 011 : le tableau de bord est ouvert à tous les rôles, filtré côté API (DashboardTests).
            "GET /api/admin/dashboard",
            "POST /api/admin/media",
            "GET /api/admin/media/{id}",
            "GET /api/admin/media/{id}/preview",
            "PATCH /api/admin/media/{id}",
            "DELETE /api/admin/media/{id}",
            // SPEC 032 (FR-004) : la page d’accueil et le constat sont ouverts aux éditeurs.
            "GET /api/admin/hero",
            "PUT /api/admin/hero",
            "POST /api/admin/hero/publish",
            "GET /api/admin/hero/preview",
            "GET /api/admin/findings",
            "PUT /api/admin/findings",
            "POST /api/admin/findings/publish",
            "GET /api/admin/findings/preview",
            // SPEC 006 : les éditeurs gèrent les actions ; seule la suppression leur est refusée
            // (ActionAuthorizationsTests).
            "GET /api/admin/actions",
            "POST /api/admin/actions",
            "PUT /api/admin/actions/order",
            "PUT /api/admin/actions/{id}/featured",
            "GET /api/admin/actions/{id}",
            "PUT /api/admin/actions/{id}",
            "POST /api/admin/actions/{id}/publish",
            "POST /api/admin/actions/{id}/unpublish",
            "GET /api/admin/actions/{id}/preview",
            // SPEC 006.2 : historique et restauration, comme les autres routes de l'action
            "GET /api/admin/actions/{id}/revisions",
            "POST /api/admin/actions/{id}/revisions/{id}/restore",
            // SPEC 010 : les éditeurs gèrent toutes les actualités, suppression des brouillons comprise
            // SPEC 032 : exports des listes d’actions et d’actualités.
            "POST /api/admin/actions/export.xlsx",
            "POST /api/admin/actions/export.pdf",
            "POST /api/admin/news/export.xlsx",
            "POST /api/admin/news/export.pdf",
            "GET /api/admin/news",
            "POST /api/admin/news",
            "POST /api/admin/news/preview-body",
            "GET /api/admin/news/{id}",
            "PUT /api/admin/news/{id}",
            "DELETE /api/admin/news/{id}",
            "POST /api/admin/news/{id}/publish",
            "POST /api/admin/news/{id}/schedule",
            "POST /api/admin/news/{id}/unschedule",
            "POST /api/admin/news/{id}/discard-draft",
            "POST /api/admin/news/{id}/unpublish",
            "GET /api/admin/news/{id}/share-preview",
            // SPEC 007 : les éditeurs gèrent le bureau et les partenaires et lisent les publics ; la suppression et
            // l'écriture des publics leur sont refusées (TeamAuthorizationTests).
            "GET /api/admin/board-members",
            "POST /api/admin/board-members",
            "GET /api/admin/board-members/{id}",
            "PUT /api/admin/board-members/{id}",
            "PUT /api/admin/board-members/{id}/status",
            "PUT /api/admin/board-members/order",
            "GET /api/admin/partners",
            "POST /api/admin/partners",
            "GET /api/admin/partners/{id}",
            "PUT /api/admin/partners/{id}",
            "PUT /api/admin/partners/order",
            "GET /api/admin/audiences",
            // SPEC 033 : passage groupé et exports des listes que l'éditeur voit (TeamViewsTests) ; l'ordre des
            // publics lui reste refusé.
            "PUT /api/admin/board-members/status",
            "POST /api/admin/board-members/export.xlsx",
            "POST /api/admin/board-members/export.pdf",
            "POST /api/admin/partners/export.xlsx",
            "POST /api/admin/partners/export.pdf",
            "POST /api/admin/audiences/export.xlsx",
            "POST /api/admin/audiences/export.pdf",
            // SPEC 008 : les éditeurs lisent « Qui sommes-nous » ; l'écriture leur est refusée
            // (AboutAuthorizationTests).
            "GET /api/admin/about",
            // SPEC 009 : les éditeurs lisent et traitent les messages ; la suppression et l'export CSV leur sont
            // refusés
            // (MessageAuthorizationTests). Le compteur est ouvert à tout compte connecté.
            "GET /api/admin/messages",
            "GET /api/admin/messages/{id}",
            "PATCH /api/admin/messages/{id}",
            "GET /api/admin/messages/ids",
            "PUT /api/admin/messages/status",
            "GET /api/admin/counters",
            // SPEC 030 : la recherche du tableau de bord ne rend à l'éditeur que des actions et des actualités
            // (DashboardSearchTests).
            "GET /api/admin/search");

    /** « GET /api/admin/medias/<uuid> » devient « GET /api/admin/medias/{id} » pour la comparer à la liste. */
    private static String model(Route route) {
        return route.method() + " " + route.path().replaceAll("[0-9a-f-]{36}", "{id}");
    }

    private record Route(String method, String path) {}

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;

    /** Toutes les routes `/api/admin/**` réellement enregistrées, avec leurs méthodes HTTP. */
    private List<Route> routesAdmin() {
        var routes = new ArrayList<Route>();
        mappings.getHandlerMethods().keySet().forEach(info -> {
            var methods = info.getMethodsCondition().getMethods();
            for (var reason : info.getPathPatternsCondition().getPatternValues()) {
                if (reason.startsWith("/api/admin/")) {
                    var path = reason.replaceAll("\\{[^}]+}", UUID.randomUUID().toString());
                    (methods.isEmpty() ? java.util.Set.of(RequestMethod.GET) : methods)
                            .forEach(m -> routes.add(new Route(m.name(), path)));
                }
            }
        });
        return routes;
    }

    @Test
    void adminRoutesAreProperlyListed() {
        var paths = routesAdmin().stream()
                .map(r -> r.method() + " " + r.path().replaceAll("[0-9a-f-]{36}", "{id}"))
                .toList();
        assertThat(paths)
                .contains(
                        "GET /api/admin/users",
                        "POST /api/admin/users",
                        "PATCH /api/admin/users/{id}",
                        "POST /api/admin/users/{id}/invitation",
                        "DELETE /api/admin/users/{id}/sessions");
    }

    @Test
    void allAdminRoutesRejectRequestWithoutSession() {
        var routes = routesAdmin();
        assertThat(routes).hasSizeGreaterThanOrEqualTo(5);
        var browser = browser();
        for (var route : routes) {
            var response = browser.call(route.method(), route.path(), "{}");
            assertThat(response.status())
                    .as("%s %s sans session", route.method(), route.path())
                    .isEqualTo(401);
        }
    }

    @Test
    void editorCannotAccessReservedRoutes() {
        var editor = openSession("EDITOR");
        var target = createUser(address(), "EDITOR", "ACTIVE");

        var list = editor.browser().get("/api/admin/users");
        var invitation = editor.browser().post("/api/admin/users", invitation("X", address(), "EDITOR"));
        var modification = editor.browser().patch("/api/admin/users/" + target, "{\"status\":\"DISABLED\"}");
        var resend = editor.browser().post("/api/admin/users/" + target + "/invitation", "{}");

        for (var response : List.of(list, invitation, modification, resend)) {
            assertThat(response.status()).isEqualTo(403);
            assertThat(response.body()).contains("Accès réservé aux administrateurs");
        }
        // Rien n'a été modifié ni envoyé.
        assertThat(jdbc.queryForObject("select status from users where id = ?", String.class, target))
                .isEqualTo("ACTIVE");
    }

    @Test
    void editorReachesNoAdminOnlyFunction() {
        var editor = openSession("EDITOR");
        for (var route : routesAdmin()) {
            if (ROUTES_OPEN_TO_EDITORS.contains(model(route))) {
                continue;
            }
            var response = editor.browser().call(route.method(), route.path(), "{}");
            assertThat(response.status())
                    .as("%s %s pour un éditeur", route.method(), route.path())
                    .isEqualTo(403);
        }
    }

    @Test
    void adminAccessesManagementRoutes() {
        var admin = openSession("ADMIN");
        assertThat(admin.browser().get("/api/admin/users").status()).isEqualTo(200);
    }

    /** SPEC 001.4 : la matrice est servie par l'API, et à l'administrateur seul (US6.1). */
    @Test
    void permissionMatrixIsServedToAdminOnly() {
        var response = openSession("ADMIN").browser().get("/api/admin/roles");
        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body())
                .contains("\"key\":\"SITE_CONTENT\"", "Accroche et constat de la page d’accueil", "AUDIT_LOG");
        assertThat(RolePermissionCatalog.all()).hasSize(12).allMatch(RolePermissionCatalog.Permission::admin);
        // Les « oui » hors administrateur, ligne à ligne : ce que les tests de droits de ce fichier constatent.
        assertThat(RolePermissionCatalog.all())
                .filteredOn(RolePermissionCatalog.Permission::editor)
                .extracting(RolePermissionCatalog.Permission::key)
                .containsExactly("SITE_CONTENT", "HOME_CONTENT", "MESSAGES");
        assertThat(RolePermissionCatalog.all())
                .filteredOn(RolePermissionCatalog.Permission::treasurer)
                .extracting(RolePermissionCatalog.Permission::key)
                .containsExactly("CASH_ENTRY", "DUES_CARDS", "REPORTS");
        for (var role : List.of("EDITOR", "TREASURER")) {
            var browser = openSession(role).browser();
            assertThat(browser.get("/api/admin/roles").status()).isEqualTo(403);
            assertThat(browser.post("/api/admin/roles/export.xlsx", "{}").status())
                    .isEqualTo(403);
            assertThat(browser.post("/api/admin/users/export.pdf", "{}").status())
                    .isEqualTo(403);
        }
    }

    /** SPEC 031, FR-011 : exports des comptes et des permissions, inscrits au journal. */
    @Test
    void adminExportsAccountsAndPermissions() {
        var browser = openSession("ADMIN").browser();
        for (var path : List.of(
                "/api/admin/users/export.xlsx",
                "/api/admin/users/export.pdf",
                "/api/admin/roles/export.xlsx",
                "/api/admin/roles/export.pdf")) {
            assertThat(browser.post(path, "{}").status()).as(path).isEqualTo(200);
        }
        assertThat(browser.post("/api/admin/roles/export.xlsx", "{\"keys\":[]}").status())
                .isEqualTo(422);
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action in ('users.exported', 'roles.exported')",
                        Integer.class))
                .isGreaterThanOrEqualTo(4);
    }

    /**
     * SPEC 001.3 (FR-010) : la matrice « Rôles et permissions » du backoffice dit vrai. Une route représentative de
     * chaque ligne marquée « non » est refusée au rôle concerné.
     */
    @Test
    void permissionMatrixMatchesEnforcedRights() {
        var editor = openSession("EDITOR");
        var treasurer = openSession("TREASURER");
        // Éditeur : caisse, cotisations, rapports, paramètres, utilisateurs, journal.
        for (var path : List.of(
                "/api/admin/cashbook/transactions",
                "/api/admin/members",
                "/api/admin/settings",
                "/api/admin/users",
                "/api/admin/audit-log")) {
            assertThat(editor.browser().get(path).status())
                    .as("GET %s pour un éditeur", path)
                    .isEqualTo(403);
        }
        // Supprimer un contenu (hors brouillon d'actualité) : réservé à l'administrateur.
        assertThat(editor.browser()
                        .call("DELETE", "/api/admin/actions/" + UUID.randomUUID(), "")
                        .status())
                .isEqualTo(403);
        // Caisse : valider une dépense ; révoquer une carte de membre : pas le trésorier.
        assertThat(treasurer
                        .browser()
                        .post("/api/admin/cashbook/transactions/" + UUID.randomUUID() + "/validate", "{}")
                        .status())
                .isEqualTo(403);
        assertThat(treasurer
                        .browser()
                        .post("/api/admin/cards/" + UUID.randomUUID() + "/revoke", "{}")
                        .status())
                .isEqualTo(403);
        // Trésorier : contenu du site, accroche, messages, paramètres, utilisateurs, journal.
        for (var path : List.of(
                "/api/admin/news",
                "/api/admin/hero",
                "/api/admin/messages",
                "/api/admin/settings",
                "/api/admin/users",
                "/api/admin/audit-log")) {
            assertThat(treasurer.browser().get(path).status())
                    .as("GET %s pour un trésorier", path)
                    .isEqualTo(403);
        }
    }
}
