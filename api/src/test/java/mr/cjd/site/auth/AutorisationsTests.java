package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/** Droits par rôle : US3.2, SC-002 (401 sans session partout) et SC-003 (rien de réservé pour un éditeur). */
class AutorisationsTests extends AuthIntegrationTest {

    /**
     * Routes `/api/admin/**` qu'un éditeur peut atteindre ({id} = un identifiant). Une spec qui ouvre une route aux
     * éditeurs l'ajoute ici, volontairement. SPEC 003 : les médias sont ouverts aux éditeurs (FR-012).
     */
    private static final List<String> ROUTES_OUVERTES_AUX_EDITEURS = List.of(
            "POST /api/admin/medias",
            "GET /api/admin/medias/{id}",
            "GET /api/admin/medias/{id}/apercu",
            "PATCH /api/admin/medias/{id}",
            "DELETE /api/admin/medias/{id}");

    /** « GET /api/admin/medias/<uuid> » devient « GET /api/admin/medias/{id} » pour la comparer à la liste. */
    private static String modele(Route route) {
        return route.methode() + " " + route.chemin().replaceAll("[0-9a-f-]{36}", "{id}");
    }

    private record Route(String methode, String chemin) {}

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;

    /** Toutes les routes `/api/admin/**` réellement enregistrées, avec leurs méthodes HTTP. */
    private List<Route> routesAdmin() {
        var routes = new ArrayList<Route>();
        mappings.getHandlerMethods().keySet().forEach(info -> {
            var methodes = info.getMethodsCondition().getMethods();
            for (var motif : info.getPathPatternsCondition().getPatternValues()) {
                if (motif.startsWith("/api/admin/")) {
                    var chemin = motif.replaceAll("\\{[^}]+}", UUID.randomUUID().toString());
                    (methodes.isEmpty() ? java.util.Set.of(RequestMethod.GET) : methodes)
                            .forEach(m -> routes.add(new Route(m.name(), chemin)));
                }
            }
        });
        return routes;
    }

    @Test
    void lesRoutesAdminSontBienRecensees() {
        var chemins = routesAdmin().stream()
                .map(r -> r.methode() + " " + r.chemin().replaceAll("[0-9a-f-]{36}", "{id}"))
                .toList();
        assertThat(chemins)
                .contains(
                        "GET /api/admin/utilisateurs",
                        "POST /api/admin/utilisateurs",
                        "PATCH /api/admin/utilisateurs/{id}",
                        "POST /api/admin/utilisateurs/{id}/invitation");
    }

    @Test
    void toutesLesRoutesAdminRefusentUneRequeteSansSession() {
        var routes = routesAdmin();
        assertThat(routes).hasSizeGreaterThanOrEqualTo(5);
        var navigateur = navigateur();
        for (var route : routes) {
            var reponse = navigateur.appeler(route.methode(), route.chemin(), "{}");
            assertThat(reponse.statut())
                    .as("%s %s sans session", route.methode(), route.chemin())
                    .isEqualTo(401);
        }
    }

    @Test
    void unEditeurNePeutPasAccederAuxRoutesReservees() {
        var editeur = sessionOuverte("EDITEUR");
        var cible = creerUtilisateur(adresse(), "EDITEUR", "ACTIF");

        var liste = editeur.navigateur().get("/api/admin/utilisateurs");
        var invitation = editeur.navigateur().post("/api/admin/utilisateurs", invitation("X", adresse(), "EDITEUR"));
        var modification = editeur.navigateur().patch("/api/admin/utilisateurs/" + cible, "{\"statut\":\"DESACTIVE\"}");
        var renvoi = editeur.navigateur().post("/api/admin/utilisateurs/" + cible + "/invitation", "{}");

        for (var reponse : List.of(liste, invitation, modification, renvoi)) {
            assertThat(reponse.statut()).isEqualTo(403);
            assertThat(reponse.corps()).contains("Accès réservé aux administrateurs");
        }
        // Rien n'a été modifié ni envoyé.
        assertThat(jdbc.queryForObject("select statut from utilisateur where id = ?", String.class, cible))
                .isEqualTo("ACTIF");
    }

    @Test
    void unEditeurNAtteintAucuneFonctionReserveeALAdministrateur() {
        var editeur = sessionOuverte("EDITEUR");
        for (var route : routesAdmin()) {
            if (ROUTES_OUVERTES_AUX_EDITEURS.contains(modele(route))) {
                continue;
            }
            var reponse = editeur.navigateur().appeler(route.methode(), route.chemin(), "{}");
            assertThat(reponse.statut())
                    .as("%s %s pour un éditeur", route.methode(), route.chemin())
                    .isEqualTo(403);
        }
    }

    @Test
    void unAdministrateurAccedeAuxRoutesDeGestion() {
        var admin = sessionOuverte("ADMIN");
        assertThat(admin.navigateur().get("/api/admin/utilisateurs").statut()).isEqualTo(200);
    }
}
