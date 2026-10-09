package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-016 : deux administrateurs qui modifient en même temps ne s'écrasent jamais en silence. */
class HeroConcurrencyTests extends HeroIntegrationTest {

    @Test
    void staleVersion() {
        var first = openSession("ADMIN").browser();
        var second = openSession("ADMIN").browser();
        var readVersion = currentVersion(second); // les deux ont chargé l'écran sur la version 0
        expected(save(first, frenchInput().version(readVersion)), HttpStatus.OK);

        var response = save(
                second,
                frenchInput()
                        .title("Un autre titre", "ت")
                        .highlightedWord(null, null)
                        .version(readVersion));

        expected(response, HttpStatus.CONFLICT);
        var problem = json(response);
        assertThat(problem.get("detail").asText())
                .isEqualTo("Une autre personne a modifié l'accroche. Rechargez la page.");
        assertThat(problem.get("updatedBy").asText()).isEqualTo("Membre de test"); // un nom, jamais l'e-mail
        assertThat(problem.get("updatedAt").asText()).isNotBlank();
        assertThat(problem.toString()).doesNotContain("@exemple.test");
        // rien n'a été écrasé
        assertThat(json(readAdmin(second)).get("working").get("title").get("fr").asText())
                .startsWith("Aidons chaque");
    }

    @Test
    void publishStaleVersion() {
        var first = openSession("ADMIN").browser();
        var second = openSession("ADMIN").browser();
        var readVersion = currentVersion(second);
        expected(save(first, publishableInput().version(readVersion)), HttpStatus.OK);

        var response = publish(second, readVersion);

        expected(response, HttpStatus.CONFLICT);
        assertThat(json(response).get("updatedAt").asText()).isNotBlank();
        assertThat(jdbc.queryForObject("select published_at is null from hero", Boolean.class))
                .isTrue();
    }

    @Test
    void realRace() throws Exception {
        var first = openSession("ADMIN").browser();
        var second = openSession("ADMIN").browser();
        int version = currentVersion(first);
        var barrier = new CyclicBarrier(2);
        var executor = Executors.newFixedThreadPool(2);
        try {
            var a = executor.submit(() -> {
                barrier.await();
                return save(
                                first,
                                frenchInput()
                                        .title("Titre A", "ا")
                                        .highlightedWord(null, null)
                                        .version(version))
                        .status();
            });
            var b = executor.submit(() -> {
                barrier.await();
                return save(
                                second,
                                frenchInput()
                                        .title("Titre B", "ب")
                                        .highlightedWord(null, null)
                                        .version(version))
                        .status();
            });

            var statuses = java.util.List.of(a.get(30, TimeUnit.SECONDS), b.get(30, TimeUnit.SECONDS));

            assertThat(statuses).containsExactlyInAnyOrder(HttpStatus.OK.value(), HttpStatus.CONFLICT.value());
        } finally {
            executor.shutdownNow();
        }
    }
}
