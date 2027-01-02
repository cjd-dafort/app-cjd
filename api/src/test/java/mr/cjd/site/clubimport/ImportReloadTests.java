package mr.cjd.site.clubimport;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import mr.cjd.site.CjdApplication;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/** SPEC 038, US4 : second chargement, démonstration présente, remise à zéro et redéploiement. */
@ExtendWith(OutputCaptureExtension.class)
class ImportReloadTests extends ImportTestSupport {

    @TempDir
    Path folder;

    private void start(String url, String demoLocations) {
        new SpringApplicationBuilder(CjdApplication.class)
                .run(
                        "--spring.datasource.url=" + url,
                        "--spring.datasource.username=" + POSTGRES.getUsername(),
                        "--spring.datasource.password=" + POSTGRES.getPassword(),
                        "--spring.profiles.active=staging",
                        "--server.port=0",
                        "--server.address=127.0.0.1",
                        "--cjd.scheduling.enabled=false",
                        "--cjd.preview.secret=cle-de-test-de-plus-de-trente-deux-octets",
                        "--cjd.media.root=" + folder.resolve("media"),
                        "--cjd.demo.mode=true",
                        "--cjd.demo.locations=" + demoLocations)
                .close();
    }

    @Test
    @DisplayName(
            "US4-1 à US4-3 : redémarrage sans ajout, second chargement refusé, recharge identique après remise à zéro")
    void reloadsOnlyAfterReset(CapturedOutput output) throws Exception {
        var url = newDatabase();
        start(url, "classpath:db/demo/site");
        command(url, "create-admin", ADMIN);
        new SampleWorkbooks().write(folder);
        assertThat(importData(url, folder, "--apply")).isZero();
        var loaded = contents(url);

        // US4-3 : une fusion redéploie la recette, toujours avec la démonstration du site.
        start(url, "classpath:db/demo/site");
        assertThat(contents(url)).isEqualTo(loaded);

        // US4-1
        assertThat(importData(url, folder, "--apply")).isEqualTo(2);
        assertThat(output.getOut()).contains("Données du club déjà chargées");
        assertThat(contents(url)).isEqualTo(loaded);

        // US4-2 et FR-020
        execute(url, "drop schema public cascade; create schema public");
        command(url, "create-admin", ADMIN);
        assertThat(importData(url, folder, "--apply")).isZero();
        // Hors journal : la démonstration du site, non rechargée ici, y écrit ses propres lignes.
        assertThat(withoutJournal(contents(url))).isEqualTo(withoutJournal(loaded));
    }

    private static String withoutJournal(String contents) {
        return contents.replaceAll(" audit_log=\\d+", "");
    }

    @Test
    @DisplayName("FR-018 : refusé si la démonstration a déjà des membres et une caisse")
    void refusedOverDemoClub(CapturedOutput output) throws Exception {
        var url = newDatabase();
        start(url, "classpath:db/demo");
        command(url, "create-admin", ADMIN);
        var before = contents(url);
        new SampleWorkbooks().write(folder);

        assertThat(importData(url, folder, "--apply")).isEqualTo(2);
        assertThat(output.getOut()).contains("La base contient déjà des membres");
        assertThat(contents(url)).isEqualTo(before);
    }
}
