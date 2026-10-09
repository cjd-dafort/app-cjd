package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** FR-001, SC-005 : routes réservées à l'administrateur (le test générique de 001 couvre aussi ces routes). */
class AutorisationsParametresTests extends ParametresIntegrationTest {

    private static final String CORPS = "{\"valeurs\":{\"don_bankily\":\"22334455\"}}";

    @Test
    void sansSessionToutEstRefuseAvec401() {
        var visiteur = navigateur();
        assertThat(visiteur.get("/api/admin/parametres").statut()).isEqualTo(401);
        assertThat(visiteur.put("/api/admin/parametres", CORPS).statut()).isEqualTo(401);
    }

    @Test
    void unEditeurEstRefuseAvec403SurLesDeuxRoutes() {
        var editeur = sessionOuverte("EDITEUR").navigateur();
        assertThat(editeur.get("/api/admin/parametres").statut()).isEqualTo(403);
        assertThat(editeur.put("/api/admin/parametres", CORPS).statut()).isEqualTo(403);
        assertThat(valeurEnBase("don_bankily")).isNull();
    }

    @Test
    void unAdministrateurPeutLireEtLaReponseGroupeLesParametres() {
        var reponse = admin().get("/api/admin/parametres");

        assertThat(reponse.statut()).isEqualTo(200);
        assertThat(reponse.corps())
                .contains("\"groupe\":\"DONS\"", "\"groupe\":\"RESEAUX\"", "\"cle\":\"don_bankily\"")
                .contains("\"champsACompleter\":15");
    }

    @Test
    void unPutSansJetonCsrfEstRefuse() {
        var session = sessionOuverte("ADMIN").navigateur();
        assertThat(session.postSansCsrf("/api/admin/parametres", CORPS).statut())
                .isIn(401, 403, 405);
    }
}
