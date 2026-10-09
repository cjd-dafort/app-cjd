package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-001, SC-005 : seul un administrateur lit ou modifie l'accroche ; un visiteur lit le publié, rien d'autre. */
class AutorisationsAccrocheTests extends AccrocheIntegrationTest {

    private static final String[][] ROUTES_ADMIN = {
        {"GET", "/api/admin/accroche", ""},
        {"PUT", "/api/admin/accroche", "{\"version\":0}"},
        {"POST", "/api/admin/accroche/publier", "{\"version\":0}"},
        {"GET", "/api/admin/accroche/apercu?lang=fr", ""},
    };

    @Test
    void sansSessionToutesLesRoutesAdminRepondent401() {
        for (var route : ROUTES_ADMIN) {
            var reponse = navigateur().appeler(route[0], route[1], route[2]);
            assertThat(reponse.statut()).as(route[0] + " " + route[1]).isEqualTo(401);
        }
    }

    @Test
    void unEditeurRecoit403SurToutesLesRoutes() {
        var editeur = sessionOuverte("EDITEUR").navigateur();
        for (var route : ROUTES_ADMIN) {
            var reponse = editeur.appeler(route[0], route[1], route[2]);
            assertThat(reponse.statut()).as(route[0] + " " + route[1]).isEqualTo(403);
            assertThat(reponse.corps()).contains("Accès réservé aux administrateurs");
        }
    }

    @Test
    void unEditeurRecoit403MemeAvecUnCorpsInvalide() {
        var editeur = sessionOuverte("EDITEUR").navigateur();

        // le 403 prime sur la validation du corps : l'éditeur n'apprend rien sur la forme attendue
        assertThat(editeur.put("/api/admin/accroche", "{\"titre\":\"pas un objet\"}")
                        .statut())
                .isEqualTo(403);
        assertThat(editeur.put("/api/admin/accroche", "pas du json").statut()).isEqualTo(403);
        assertThat(editeur.post("/api/admin/accroche/publier", "{}").statut()).isEqualTo(403);
    }

    @Test
    void unEditeurNeModifiePasLAccroche() {
        var editeur = sessionOuverte("EDITEUR").navigateur();

        editeur.put("/api/admin/accroche", saisieFrancaise().version(0).json());

        assertThat(jdbc.queryForObject("select titre_fr is null and brouillon is null from accroche", Boolean.class))
                .isTrue();
    }

    @Test
    void unAdministrateurAccedeATout() {
        var admin = sessionOuverte("ADMIN").navigateur();

        attendu(lireAdmin(admin), HttpStatus.OK);
        attendu(admin.get("/api/admin/accroche/apercu?lang=fr"), HttpStatus.OK);
        attendu(enregistrer(admin, saisieFrancaise().version(0)), HttpStatus.OK);
    }

    @Test
    void laLectureSansSessionDuPublieEstOuverte() {
        assertThat(lirePublic("fr").statut()).isEqualTo(200);
    }

    @Test
    void sansJetonCsrfLEnregistrementEstRefuse() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = admin.postSansCsrf("/api/admin/accroche/publier", "{\"version\":0}");

        assertThat(reponse.statut()).isEqualTo(403);
    }
}
