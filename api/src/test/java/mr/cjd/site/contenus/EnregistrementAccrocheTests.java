package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** US1 : « Enregistrer » sauvegarde la version de travail, le site ne change pas (FR-003, FR-007, FR-014). */
class EnregistrementAccrocheTests extends AccrocheIntegrationTest {

    private static List<String> champsEnErreur(JsonNode probleme) {
        var champs = new java.util.ArrayList<String>();
        probleme.get("erreurs").forEach(e -> champs.add(e.get("champ").asText()));
        return champs;
    }

    @Test
    void siteInchange() {
        var admin = sessionOuverte("ADMIN").navigateur();
        lirePublic("fr"); // le cache public contient déjà « rien de publié »

        var reponse = enregistrer(admin, saisieFrancaise().version(0));

        attendu(reponse, HttpStatus.OK);
        var publie = json(lirePublic("fr"));
        assertThat(publie.get("titre").isNull()).isTrue();
        assertThat(publie.get("apercu").asBoolean()).isFalse();
        assertThat(json(reponse).get("statut").asText()).isEqualTo("BROUILLON");
        assertThat(json(reponse).get("travail").get("titre").get("fr").asText()).startsWith("Aidons chaque");
    }

    @Test
    void lesLimitesDeLongueurSontRefusees() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var saisie = saisieFrancaise()
                .version(0)
                .titre("t".repeat(91), "ت")
                .motValeur(null, null)
                .intro("ok", "ا".repeat(221))
                .bouton1("b".repeat(25), "ب");

        var reponse = enregistrer(admin, saisie);

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        var probleme = json(reponse);
        assertThat(champsEnErreur(probleme)).containsExactly("titre.fr", "intro.ar", "bouton1.fr");
        assertThat(probleme.get("erreurs").get(0).get("message").asText()).isEqualTo("90 caractères au plus");
        assertThat(probleme.get("erreurs").get(1).get("message").asText()).isEqualTo("220 caractères au plus");
        assertThat(probleme.get("erreurs").get(2).get("message").asText()).isEqualTo("24 caractères au plus");
        // rien n'est modifié (FR-014)
        assertThat(jdbc.queryForObject("select brouillon is null from accroche", Boolean.class))
                .isTrue();
        assertThat(versionActuelle(admin)).isZero();
    }

    @Test
    void lesLimitesSontExactesAuPointDeCode() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(
                admin,
                saisieFrancaise()
                        .version(0)
                        .titre("t".repeat(90), "ت".repeat(90))
                        .motValeur(null, null)
                        .intro("i".repeat(220), "ا".repeat(220))
                        .bouton1("b".repeat(24), "ب".repeat(24)));

        attendu(reponse, HttpStatus.OK);
    }

    @Test
    void uneSeuleErreurAnnuleTout() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var saisie = saisieFrancaise().version(0).bouton2("b".repeat(25), "ب"); // un champ invalide, les autres valides

        var reponse = enregistrer(admin, saisie);

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(jdbc.queryForObject(
                        "select brouillon is null and statut = 'BROUILLON' from accroche", Boolean.class))
                .isTrue();
        assertThat(actionsDuJournal()).doesNotContain("accroche.enregistree");
    }

    @Test
    void uneSaisieEntierementVideEstEnregistrable() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(admin, new Saisie().version(0));

        attendu(reponse, HttpStatus.OK); // FR-017 : l'enregistrement reste possible avec des champs vides
        assertThat(json(reponse).get("version").asInt()).isZero();
    }

    @Test
    void lesCaracteresDeFormatageBidirectionnelSontRefuses() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(
                admin, saisieFrancaise().version(0).titre("Titre‮Inverse", "ت").motValeur(null, null));

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(champsEnErreur(json(reponse))).containsExactly("titre.fr");
        assertThat(json(reponse).get("erreurs").get(0).get("message").asText()).isEqualTo("Caractères non autorisés");
    }

    @Test
    void lesTextesSontNettoyesALEnregistrement() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = enregistrer(
                admin,
                saisieFrancaise()
                        .version(0)
                        .titre("  Aidons \n  chaque   élève  ", "   ")
                        .motValeur(null, null));

        attendu(reponse, HttpStatus.OK);
        var travail = json(reponse).get("travail");
        assertThat(travail.get("titre").get("fr").asText()).isEqualTo("Aidons chaque élève");
        assertThat(travail.get("titre").get("ar").isNull()).isTrue(); // texte blanc = vide
    }

    @Test
    void laVersionEstObligatoire() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = admin.put("/api/admin/accroche", "{\"titre\":{\"fr\":\"Titre\"}}");

        attendu(reponse, HttpStatus.BAD_REQUEST);
    }

    @Test
    void enregistrerSansChangementNeChangeNiVersionNiAuteur() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var premiere = enregistrer(admin, saisieFrancaise().version(0));
        var version = json(premiere).get("version").asInt();

        var seconde = enregistrer(admin, saisieFrancaise().version(version));

        attendu(seconde, HttpStatus.OK);
        assertThat(json(seconde).get("version").asInt()).isEqualTo(version);
        assertThat(json(seconde).get("modifieLe")).isEqualTo(json(premiere).get("modifieLe"));
    }
}
