package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** US4-5 : un arabe incomplet n'empêche pas de publier, mais il est signalé (FR-009). */
class ArabeIncompletTests extends AccrocheIntegrationTest {

    private static List<String> textes(JsonNode tableau) {
        var liste = new ArrayList<String>();
        tableau.forEach(n -> liste.add(n.asText()));
        return liste;
    }

    private static List<String> champs(JsonNode avertissements) {
        var liste = new ArrayList<String>();
        avertissements.forEach(n -> liste.add(n.get("champ").asText()));
        return liste;
    }

    @Test
    void champsArVides() {
        var admin = sessionOuverte("ADMIN").navigateur();
        enregistrerEtLireVersion(
                admin,
                saisiePubliable()
                        .titre("Aidons chaque élève de Dafort à réussir ses examens.", null)
                        .motValeur("réussir", null) // FR renseigné, AR vide
                        .bouton2("Devenir bénévole", null));

        var corps = json(lireAdmin(admin));

        assertThat(textes(corps.get("champsArVides"))).containsExactly("titre", "motValeur", "bouton2");
    }

    @Test
    void unChampVideDesDeuxCotesNEstPasSignale() {
        var admin = sessionOuverte("ADMIN").navigateur();
        enregistrerEtLireVersion(admin, saisiePubliable().motValeur(null, null).bouton2("Contact", "اتصل"));

        var corps = json(lireAdmin(admin));

        assertThat(textes(corps.get("champsArVides"))).doesNotContain("motValeur");
    }

    @Test
    void motValeurNEstCompteQueSiLeMotFrancaisEstRenseigne() {
        var admin = sessionOuverte("ADMIN").navigateur();
        enregistrerEtLireVersion(admin, saisiePubliable().motValeur(null, null));
        assertThat(json(lireAdmin(admin)).get("completudeAr").get("total").asInt())
                .isEqualTo(4);

        enregistrerEtLireVersion(admin, saisiePubliable()); // mot « réussir » renseigné en FR et en AR
        assertThat(json(lireAdmin(admin)).get("completudeAr").get("total").asInt())
                .isEqualTo(5);
    }

    @Test
    void completudeAr() {
        var admin = sessionOuverte("ADMIN").navigateur();
        enregistrerEtLireVersion(
                admin,
                saisiePubliable()
                        .titre("Aidons chaque élève de Dafort à réussir ses examens.", null)
                        .motValeur(null, null)
                        .bouton2("Contact", null));

        var completude = json(lireAdmin(admin)).get("completudeAr");

        // titre, intro, bouton1, bouton2 renseignés en français ; l'arabe manque pour titre et bouton2 : « 2 / 4 ».
        assertThat(completude.get("remplis").asInt()).isEqualTo(2);
        assertThat(completude.get("total").asInt()).isEqualTo(4);
    }

    @Test
    void arabeIncompletAvertit() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(
                admin,
                saisiePubliable()
                        .titre("Aidons chaque élève de Dafort à réussir ses examens.", null)
                        .motValeur(null, null)
                        .bouton1("Faire un don", null));

        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.OK); // la publication réussit
        var avertissements = json(reponse).get("avertissements");
        assertThat(champs(avertissements)).containsExactly("titre", "bouton1");
        assertThat(avertissements.get(0).get("message").asText())
                .startsWith("Version arabe incomplète")
                .contains("Titre");
        assertThat(json(lirePublic("ar")).get("titre").isNull()).isTrue(); // l'arabe affiche le repère
    }

    @Test
    void arabeCompletSansAvertissement() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(admin, saisiePubliable());

        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.OK);
        assertThat(json(reponse).get("avertissements")).isEmpty();
        assertThat(json(reponse).get("accroche").get("champsArVides")).isEmpty();
    }
}
