package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4-1 à US4-4, FR-010 : l'écran sait si la section en ligne est à jour, qui l'a modifiée et quand. */
class FindingsStateTests extends FindingsIntegrationTest {

    @Test
    void neverPublishedIsDraftWithoutAuthor() {
        var body = json(readAdmin(openSession("ADMIN").browser()));

        assertThat(body.get("status").asText()).isEqualTo("DRAFT");
        assertThat(body.get("publishedAt").isNull()).isTrue();
        assertThat(body.get("updatedBy").isNull()).isTrue();
        assertThat(body.get("toConfirmCount").asInt()).isZero();
    }

    @Test
    void savedThenPublishedThenModified() {
        var admin = openSession("ADMIN").browser();

        saveAndReadVersion(admin, publishableInput());
        var saved = json(readAdmin(admin));
        assertThat(saved.get("status").asText()).isEqualTo("DRAFT");
        assertThat(saved.get("updatedBy").asText()).isEqualTo("Membre de test");
        assertThat(saved.get("updatedAt").asText()).isNotBlank();

        expected(publish(admin, saved.get("version").asInt()), HttpStatus.OK);
        var published = json(readAdmin(admin));
        assertThat(published.get("status").asText()).isEqualTo("PUBLISHED");
        assertThat(published.get("publishedBy").asText()).isEqualTo("Membre de test");

        saveAndReadVersion(admin, publishableInput().title("Nouveau titre", "عنوان جديد"));
        assertThat(json(readAdmin(admin)).get("status").asText()).isEqualTo("PUBLISHED_MODIFIED");
        assertThat(json(readPublic("fr")).get("title").asText()).startsWith("En 2024-2025");
    }

    @Test
    void toConfirmCountFollowsWorkingVersion() {
        var admin = openSession("ADMIN").browser();

        saveAndReadVersion(admin, publishableInput().examResult(57, 73, "brevet", "شهادة", true));

        assertThat(json(readAdmin(admin)).get("toConfirmCount").asInt()).isEqualTo(1);
    }
}
