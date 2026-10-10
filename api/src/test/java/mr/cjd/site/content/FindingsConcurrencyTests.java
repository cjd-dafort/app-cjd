package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-018 : deux administrateurs qui modifient en même temps ne s'écrasent jamais en silence. */
class FindingsConcurrencyTests extends FindingsIntegrationTest {

    @Test
    void staleVersionIsRejectedWithAuthor() {
        var first = openSession("ADMIN").browser();
        var second = openSession("ADMIN").browser();
        var readVersion = currentVersion(second);
        expected(save(first, publishableInput().version(readVersion)), HttpStatus.OK);

        var response = save(second, publishableInput().title("Autre titre", "ع").version(readVersion));

        expected(response, HttpStatus.CONFLICT);
        var problem = json(response);
        assertThat(problem.get("detail").asText())
                .isEqualTo("Une autre personne a modifié le constat. Rechargez la page.");
        assertThat(problem.get("updatedBy").asText()).isEqualTo("Membre de test");
        assertThat(problem.get("updatedAt").asText()).isNotBlank();
        assertThat(json(readAdmin(second)).get("working").get("title").get("fr").asText())
                .startsWith("En 2024-2025");
    }

    @Test
    void publishingStaleVersionIsRejected() {
        var first = openSession("ADMIN").browser();
        var second = openSession("ADMIN").browser();
        var readVersion = currentVersion(second);
        expected(save(first, publishableInput().version(readVersion)), HttpStatus.OK);

        expected(publish(second, readVersion), HttpStatus.CONFLICT);
        assertThat(jdbc.queryForObject("select published_at is null from findings", Boolean.class))
                .isTrue();
    }
}
