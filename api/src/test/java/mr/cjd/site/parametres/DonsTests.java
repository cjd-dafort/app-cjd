package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1 : numéros de don (scénarios 1 à 4) et en-tête de cache de l'API publique (R-04). */
class DonsTests extends ParametresIntegrationTest {

    @Test
    void unNumeroBankilyVideAfficheSonRepereSurLApiPublique() {
        var reponse = publics("fr");

        assertStatut(reponse, HttpStatus.OK);
        assertThat(reponse.corps()).contains("\"don_bankily\":{\"repere\":\"[NUMÉRO BANKILY]\"}");
    }

    @Test
    void unNumeroMasrviVideAfficheSonRepere() {
        assertThat(publics("fr").corps()).contains("\"don_masrvi\":{\"repere\":\"[NUMÉRO MASRVI]\"}");
    }

    @Test
    void unNumeroEnregistreEstVisibleSurLApiPubliqueImmediatement() {
        // On remplit d'abord le cache avec l'ancienne valeur (repère) : l'enregistrement doit le vider.
        assertThat(publics("fr").corps()).contains("[NUMÉRO BANKILY]");

        var reponse = enregistrer(admin(), "don_bankily", "22 33 44 55");

        assertStatut(reponse, HttpStatus.OK);
        var apres = publics("fr").corps();
        assertThat(apres).contains("\"don_bankily\":{\"valeur\":\"22334455\",\"affichage\":\"22 33 44 55\"}");
        assertThat(apres).doesNotContain("[NUMÉRO BANKILY]");
    }

    @Test
    void unNumeroSansHuitChiffresEstRefuseEtRienNEstEcrit() {
        var reponse = enregistrer(admin(), "don_bankily", "2233");

        assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(reponse.corps())
                .contains("\"champ\":\"don_bankily\"")
                .contains("Le numéro doit contenir 8 chiffres");
        assertThat(valeurEnBase("don_bankily")).isNull();
    }

    @Test
    void lesReponsesPubliquesPortentCacheControlMaxAge30() {
        var reponse = publics("fr");

        assertThat(reponse.entete("Cache-Control")).contains("max-age=30").contains("public");
    }

    @Test
    void laLangueEstObligatoireEtConnue() {
        assertStatut(navigateur().get("/api/public/parametres"), HttpStatus.BAD_REQUEST);
        assertStatut(navigateur().get("/api/public/parametres?lang=en"), HttpStatus.BAD_REQUEST);
    }
}
