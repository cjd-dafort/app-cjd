package mr.cjd.site.commun;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;

class ErreursHandlerTests extends AuthIntegrationTest {

    @Test
    void uneAdresseInvalideDonneUneErreurRfc9457AvecLeChampEnFaute() {
        var reponse = navigateur().post("/api/auth/lien", json("email", "pas-une-adresse"));
        assertThat(reponse.statut()).isEqualTo(400);
        assertThat(reponse.entete("Content-Type")).contains("application/problem+json");
        assertThat(reponse.corps()).contains("\"erreurs\"").contains("\"champ\":\"email\"");
        assertThat(reponse.corps()).contains("Adresse e-mail invalide");
    }

    @Test
    void lErreurTropDeDemandesPorteLeDelaiDeNouvelEssai() {
        var navigateur = navigateur();
        var email = adresse();
        for (int i = 0; i < 3; i++) {
            assertThat(navigateur.post("/api/auth/lien", json("email", email)).statut())
                    .isEqualTo(202);
        }
        var refus = navigateur.post("/api/auth/lien", json("email", email));
        assertThat(refus.statut()).isEqualTo(429);
        assertThat(refus.entete("Retry-After")).isNotNull();
        assertThat(refus.entete("Content-Type")).contains("application/problem+json");
    }
}
