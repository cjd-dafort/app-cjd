package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** US1 : « Publier » remplace la version en ligne ; le visiteur ne voit que le publié (FR-003, FR-011, FR-017). */
class HeroPublicationTests extends HeroIntegrationTest {

    private static List<String> fieldsInError(JsonNode problem) {
        var fields = new ArrayList<String>();
        problem.get("errors").forEach(e -> fields.add(e.get("field").asText()));
        return fields;
    }

    @Test
    void visibleAfterPublication() {
        var admin = openSession("ADMIN").browser();
        readPublic("fr"); // remplit le cache avec « rien de publié » : la publication doit le vider
        var version = saveAndReadVersion(admin, publishableInput());

        var response = publish(admin, version);

        expected(response, HttpStatus.OK);
        var published = json(readPublic("fr"));
        assertThat(published.get("title").asText()).isEqualTo("Aidons chaque élève de Dafort à réussir ses examens.");
        assertThat(published.get("button1").asText()).isEqualTo("Faire un don");
        assertThat(published.get("preview").asBoolean()).isFalse();
        assertThat(json(response).get("hero").get("status").asText()).isEqualTo("PUBLISHED");
        assertThat(json(readPublic("ar")).get("title").asText()).startsWith("لنساعد");
    }

    @Test
    void visitorSeesOnlyPublished() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(admin, publishableInput());
        expected(publish(admin, version), HttpStatus.OK);

        // une nouvelle version de travail, enregistrée mais pas publiée
        saveAndReadVersion(
                admin,
                publishableInput()
                        .title("Un autre titre, pas encore publié", "ت")
                        .highlightedWord(null, null));

        assertThat(json(readPublic("fr")).get("title").asText())
                .isEqualTo("Aidons chaque élève de Dafort à réussir ses examens.");
        var admin2 = json(readAdmin(admin));
        assertThat(admin2.get("status").asText()).isEqualTo("PUBLISHED_MODIFIED");
        assertThat(admin2.get("working").get("title").get("fr").asText())
                .isEqualTo("Un autre titre, pas encore publié");
    }

    @Test
    void frenchFieldsAreRequiredToPublish() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(
                admin, new InputData().title(null, "عنوان").intro("Intro", null).button1("Don", null));

        var response = publish(admin, version);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        // FR-017 : sans photo, la publication est aussi refusée sur le champ photoId (US3).
        assertThat(fieldsInError(json(response))).containsExactly("title.fr", "button2.fr", "photoId");
        assertThat(json(response).get("errors").get(0).get("message").asText()).isEqualTo("À renseigner pour publier");
        assertThat(jdbc.queryForObject("select published_at is null from hero", Boolean.class))
                .isTrue();
        assertThat(json(readPublic("fr")).get("title").isNull()).isTrue();
    }

    @Test
    void frenchButtonLabelIsRequiredButNotArabic() {
        var admin = openSession("ADMIN").browser();
        var withoutFrench = saveAndReadVersion(admin, publishableInput().button1(null, "تبرّع"));
        expected(publish(admin, withoutFrench), HttpStatus.UNPROCESSABLE_CONTENT);

        var version = saveAndReadVersion(admin, publishableInput().button1("Faire un don", null));
        var response = publish(admin, version);

        expected(response, HttpStatus.OK); // libellé arabe vide : publiable
        assertThat(json(readPublic("ar")).get("button1").isNull()).isTrue();
        assertThat(json(readPublic("fr")).get("button1").asText()).isEqualTo("Faire un don");
    }

    @Test
    void nothingToPublish() {
        var admin = openSession("ADMIN").browser();

        var response = publish(admin, 0);

        expected(response, HttpStatus.CONFLICT);
        assertThat(json(response).get("detail").asText()).isEqualTo("Aucune modification à publier");
    }

    @Test
    void publishingSameVersionTwiceIsRejected() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(admin, publishableInput());
        var first = publish(admin, version);
        expected(first, HttpStatus.OK);

        var seconde = publish(admin, json(first).get("hero").get("version").asInt());

        expected(seconde, HttpStatus.CONFLICT);
        assertThat(json(seconde).get("detail").asText()).isEqualTo("Aucune modification à publier");
    }

    @Test
    void publicationLeavesPublishedVersion() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(admin, publishableInput());

        var body = json(publish(admin, version)).get("hero");

        assertThat(body.get("publishedAt").isNull()).isFalse();
        assertThat(body.get("publishedBy").asText()).isEqualTo("Membre de test");
        assertThat(jdbc.queryForObject("select draft is null from hero", Boolean.class))
                .isTrue();
    }
}
