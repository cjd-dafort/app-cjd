package mr.cjd.site.clubimport;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/** SPEC 038, US3 : contrôle à blanc, codes de retour, base inchangée. */
@ExtendWith(OutputCaptureExtension.class)
class ImportCommandTests extends ImportTestSupport {

    @TempDir
    Path folder;

    @Test
    @DisplayName("US3-1 : à blanc, le rapport est complet et la base inchangée ; usage : code 1")
    void dryRunChangesNothing(CapturedOutput output) throws Exception {
        var url = readyDatabase();
        new SampleWorkbooks().write(folder);

        assertThat(importData(url, folder)).isZero();
        assertThat(output.getOut())
                .contains("Adhesions:4 PHONE_MISSING")
                .containsPattern("Versements +3 +3 +800 +800 +0")
                .contains("rien n'a été modifié");
        assertThat(contents(url)).isEqualTo(EMPTY);

        assertThat(importData(url, folder.resolve("absent"))).isEqualTo(1);
        assertThat(command(url, "import-club-data", folder.toString(), "--spring.profiles.active=dev"))
                .as("auteur obligatoire")
                .isEqualTo(1);
        execute(url, "update users set role = 'EDITOR'");
        assertThat(importData(url, folder, "--apply"))
                .as("l'auteur doit être administrateur")
                .isEqualTo(1);
        assertThat(contents(url)).isEqualTo(EMPTY);
    }

    @Test
    @DisplayName("US3-2 et US3-3 : une anomalie bloquante empêche tout ; une autre est chargée telle quelle")
    void blockingAnomalyPreventsLoading(CapturedOutput output) throws Exception {
        var url = readyDatabase();
        new SampleWorkbooks().withoutDecision("Sorties;3").write(folder);

        assertThat(importData(url, folder, "--apply")).isEqualTo(3);
        assertThat(output.getOut()).contains("Sorties:3 CATEGORY_MISSING (bloquante)");
        assertThat(contents(url)).isEqualTo(EMPTY);

        new SampleWorkbooks().write(folder);
        assertThat(importData(url, folder, "--apply")).isZero();
        assertThat(query(url, "select name from member where phone_pending")).containsExactly("Fictif Septième");
    }
}
