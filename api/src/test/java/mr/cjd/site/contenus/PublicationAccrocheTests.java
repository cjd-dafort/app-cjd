package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** US1 : « Publier » remplace la version en ligne ; le visiteur ne voit que le publié (FR-003, FR-011, FR-017). */
class PublicationAccrocheTests extends AccrocheIntegrationTest {

    private static List<String> champsEnErreur(JsonNode probleme) {
        var champs = new ArrayList<String>();
        probleme.get("erreurs").forEach(e -> champs.add(e.get("champ").asText()));
        return champs;
    }

    @Test
    void visibleApresPublication() {
        var admin = sessionOuverte("ADMIN").navigateur();
        lirePublic("fr"); // remplit le cache avec « rien de publié » : la publication doit le vider
        var version = enregistrerEtLireVersion(admin, saisiePubliable());

        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.OK);
        var publie = json(lirePublic("fr"));
        assertThat(publie.get("titre").asText()).isEqualTo("Aidons chaque élève de Dafort à réussir ses examens.");
        assertThat(publie.get("bouton1").asText()).isEqualTo("Faire un don");
        assertThat(publie.get("apercu").asBoolean()).isFalse();
        assertThat(json(reponse).get("accroche").get("statut").asText()).isEqualTo("PUBLIE");
        assertThat(json(lirePublic("ar")).get("titre").asText()).startsWith("لنساعد");
    }

    @Test
    void visiteurNeVoitQueLePublie() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(admin, saisiePubliable());
        attendu(publier(admin, version), HttpStatus.OK);

        // une nouvelle version de travail, enregistrée mais pas publiée
        enregistrerEtLireVersion(
                admin,
                saisiePubliable()
                        .titre("Un autre titre, pas encore publié", "ت")
                        .motValeur(null, null));

        assertThat(json(lirePublic("fr")).get("titre").asText())
                .isEqualTo("Aidons chaque élève de Dafort à réussir ses examens.");
        var admin2 = json(lireAdmin(admin));
        assertThat(admin2.get("statut").asText()).isEqualTo("PUBLIE_MODIFIE");
        assertThat(admin2.get("travail").get("titre").get("fr").asText())
                .isEqualTo("Un autre titre, pas encore publié");
    }

    @Test
    void lesChampsFrancaisSontObligatoiresPourPublier() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(
                admin, new Saisie().titre(null, "عنوان").intro("Intro", null).bouton1("Don", null));

        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        // FR-017 : sans photo, la publication est aussi refusée sur le champ photoId (US3).
        assertThat(champsEnErreur(json(reponse))).containsExactly("titre.fr", "bouton2.fr", "photoId");
        assertThat(json(reponse).get("erreurs").get(0).get("message").asText()).isEqualTo("À renseigner pour publier");
        assertThat(jdbc.queryForObject("select publie_le is null from accroche", Boolean.class))
                .isTrue();
        assertThat(json(lirePublic("fr")).get("titre").isNull()).isTrue();
    }

    @Test
    void leLibelleFrancaisDUnBoutonEstObligatoireMaisPasLArabe() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var sansFrancais = enregistrerEtLireVersion(admin, saisiePubliable().bouton1(null, "تبرّع"));
        attendu(publier(admin, sansFrancais), HttpStatus.UNPROCESSABLE_CONTENT);

        var version = enregistrerEtLireVersion(admin, saisiePubliable().bouton1("Faire un don", null));
        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.OK); // libellé arabe vide : publiable
        assertThat(json(lirePublic("ar")).get("bouton1").isNull()).isTrue();
        assertThat(json(lirePublic("fr")).get("bouton1").asText()).isEqualTo("Faire un don");
    }

    @Test
    void rienAPublier() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = publier(admin, 0);

        attendu(reponse, HttpStatus.CONFLICT);
        assertThat(json(reponse).get("detail").asText()).isEqualTo("Aucune modification à publier");
    }

    @Test
    void publierDeuxFoisLaMemeVersionEstRefuse() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(admin, saisiePubliable());
        var premiere = publier(admin, version);
        attendu(premiere, HttpStatus.OK);

        var seconde =
                publier(admin, json(premiere).get("accroche").get("version").asInt());

        attendu(seconde, HttpStatus.CONFLICT);
        assertThat(json(seconde).get("detail").asText()).isEqualTo("Aucune modification à publier");
    }

    @Test
    void lePublicationLaisseUneVersionPubliee() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(admin, saisiePubliable());

        var corps = json(publier(admin, version)).get("accroche");

        assertThat(corps.get("publieLe").isNull()).isFalse();
        assertThat(corps.get("publiePar").asText()).isEqualTo("Membre de test");
        assertThat(jdbc.queryForObject("select brouillon is null from accroche", Boolean.class))
                .isTrue();
    }
}
