package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class FiltreDerniereActiviteTests extends AuthIntegrationTest {

    @Test
    void laDerniereActiviteEstMiseAJourAuPlusUneFoisParIntervalle() {
        var email = adresse();
        var id = creerUtilisateur(email, "EDITEUR", "ACTIF");
        var navigateur = navigateur();
        connecter(navigateur, email);

        jdbc.update("update utilisateur set derniere_activite = null where id = ?", id);
        navigateur.get("/api/auth/moi");
        assertThat(derniereActivite(id)).isNotNull();

        jdbc.update("update utilisateur set derniere_activite = null where id = ?", id);
        navigateur.get("/api/auth/moi"); // dans l'intervalle de 5 minutes : pas de nouvelle écriture
        assertThat(derniereActivite(id)).isNull();
    }

    private Object derniereActivite(java.util.UUID id) {
        return jdbc.queryForObject("select derniere_activite from utilisateur where id = ?", Object.class, id);
    }
}
