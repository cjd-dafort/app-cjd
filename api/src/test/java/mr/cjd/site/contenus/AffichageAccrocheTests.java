package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** Lecture publique de l'accroche : version publiée, par langue, jamais de texte d'une autre langue (FR-011, FR-012). */
class AffichageAccrocheTests extends AccrocheIntegrationTest {

    @Test
    void rienDePublie() {
        var reponse = lirePublic("fr");

        attendu(reponse, HttpStatus.OK); // première mise en ligne : pas d'erreur, des champs vides
        var corps = json(reponse);
        for (var champ : new String[] {"titre", "motValeur", "intro", "bouton1", "bouton2", "photo"}) {
            assertThat(corps.get(champ).isNull()).as(champ).isTrue();
        }
        assertThat(corps.get("apercu").asBoolean()).isFalse();
    }

    @Test
    void lesLanguesSontIndependantes() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(admin, saisiePubliable().bouton1("Faire un don", null));
        attendu(publier(admin, version), HttpStatus.OK);

        var fr = json(lirePublic("fr"));
        var ar = json(lirePublic("ar"));

        assertThat(fr.get("bouton1").asText()).isEqualTo("Faire un don");
        assertThat(ar.get("bouton1").isNull()).isTrue(); // jamais le français à la place
        assertThat(ar.get("titre").asText()).startsWith("لنساعد");
        assertThat(ar.get("bouton2").asText()).isEqualTo("انضم متطوعًا");
        assertThat(fr.get("motValeur").asText()).isEqualTo("réussir");
        assertThat(ar.get("motValeur").asText()).isEqualTo("النجاح");
    }

    @Test
    void laLangueEstObligatoireEtValidee() {
        var sansLangue = navigateur().get("/api/public/accroche");
        var inconnue = navigateur().get("/api/public/accroche?lang=de");

        attendu(sansLangue, HttpStatus.BAD_REQUEST);
        attendu(inconnue, HttpStatus.BAD_REQUEST);
        assertThat(json(inconnue).get("detail").asText()).isEqualTo("La langue demandée doit être « fr » ou « ar ».");
    }

    @Test
    void laReponsePubliqueEstMiseEnCacheTrenteSecondes() {
        var reponse = lirePublic("fr");

        assertThat(reponse.entete("Cache-Control")).contains("public").contains("max-age=30");
    }
}
