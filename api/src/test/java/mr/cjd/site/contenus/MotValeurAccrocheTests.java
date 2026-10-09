package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** US2 : le mot mis en valeur apparaît tel quel dans le titre de sa langue, sinon rien n'est enregistré (FR-006). */
class MotValeurAccrocheTests extends AccrocheIntegrationTest {

    private static String message(JsonNode probleme, String champ) {
        for (var erreur : probleme.get("erreurs")) {
            if (erreur.get("champ").asText().equals(champ)) {
                return erreur.get("message").asText();
            }
        }
        return null;
    }

    @Test
    void motAbsentDuTitre() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(admin, saisieFrancaise().version(0).motValeur("inexistant", null));

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(reponse), "motValeur.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
        assertThat(jdbc.queryForObject("select brouillon is null from accroche", Boolean.class))
                .isTrue(); // rien n'est enregistré
    }

    @Test
    void memeRegleEnArabeAvecLeTitreArabe() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(admin, saisieFrancaise().version(0).motValeur("réussir", "كلمة غائبة"));

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(reponse), "motValeur.ar")).isEqualTo("Doit apparaître tel quel dans le titre");
        assertThat(message(json(reponse), "motValeur.fr")).isNull(); // le mot français est valide
    }

    @Test
    void unMotArabePresentDansLeTitreArabeEstAccepte() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(admin, saisieFrancaise().version(0).motValeur("réussir", "النجاح"));

        attendu(reponse, HttpStatus.OK);
    }

    @Test
    void motEtTitreDeLAutreLangue() {
        var admin = sessionOuverte("ADMIN").navigateur();
        // « النجاح » figure dans le titre arabe, pas dans le titre français : refusé pour le français
        var reponse = enregistrer(admin, saisieFrancaise().version(0).motValeur("النجاح", null));

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(reponse), "motValeur.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
    }

    @Test
    void motVideAccepte() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(admin, saisieFrancaise().version(0).motValeur(null, "   "));

        attendu(reponse, HttpStatus.OK); // pas de mise en valeur : le titre s'affichera en entier
    }

    @Test
    void nfcLeMotSaisiDecomposeEstAcceptePuisEnregistreComposé() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var decompose = "réussir"; // e + accent combinant, titre en é composé

        var reponse = enregistrer(admin, saisieFrancaise().version(0).motValeur(decompose, null));

        attendu(reponse, HttpStatus.OK);
        assertThat(json(reponse).get("travail").get("motValeur").get("fr").asText())
                .isEqualTo("réussir");
    }

    @Test
    void laCasseEstRespectee() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(admin, saisieFrancaise().version(0).motValeur("Réussir", null));

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(reponse), "motValeur.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
    }

    @Test
    void lesEspacesDeBordDuMotSontIgnores() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(admin, saisieFrancaise().version(0).motValeur("  réussir ", null));

        attendu(reponse, HttpStatus.OK);
    }

    @Test
    void unMotSansTitreEstRefuse() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(
                admin, saisieFrancaise().version(0).titre(null, null).motValeur("réussir", null));

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(reponse), "motValeur.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
    }

    @Test
    void titreModifieApresLeMot() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(admin, saisieFrancaise());

        // le nouveau titre ne contient plus le mot « réussir » déjà enregistré
        var reponse = enregistrer(admin, saisieFrancaise().version(version).titre("Un titre sans le mot", "ت"));

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(reponse), "motValeur.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
        assertThat(json(lireAdmin(admin)).get("travail").get("titre").get("fr").asText())
                .startsWith("Aidons chaque"); // l'ancienne version de travail est intacte
    }

    @Test
    void unMotTropLongNeRecoitQuUneErreur() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(admin, saisieFrancaise().version(0).motValeur("m".repeat(91), null));

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        var erreurs = json(reponse).get("erreurs");
        assertThat(erreurs).hasSize(1);
        assertThat(erreurs.get(0).get("message").asText()).isEqualTo("90 caractères au plus");
    }

    @Test
    void publierRevérifieLaRegle() {
        var admin = sessionOuverte("ADMIN").navigateur();
        // Brouillon forcé en base avec un mot absent du titre (contournement de l'écran et de l'enregistrement)
        jdbc.update(
                "update accroche set brouillon = ?::jsonb, statut = 'BROUILLON', version = 1 where id = 1",
                "{\"titre\":{\"fr\":\"Un titre\"},\"motValeur\":{\"fr\":\"absent\"},\"intro\":{\"fr\":\"Intro\"},"
                        + "\"bouton1\":{\"fr\":\"B1\"},\"bouton2\":{\"fr\":\"B2\"}}");

        var reponse = publier(admin, 1);

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(reponse), "motValeur.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
        assertThat(json(lirePublic("fr")).get("titre").isNull()).isTrue(); // jamais publié (SC-004)
    }
}
