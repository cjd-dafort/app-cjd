package mr.cjd.site.clubimport;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/** SPEC 038, US2-3 : ni nom, ni téléphone, ni montant individuel dans les sorties, même si la base refuse une ligne. */
@ExtendWith(OutputCaptureExtension.class)
class ImportOutputTests extends ImportTestSupport {

    private static final String[] SECRETS = {
        "Fictif", "22000001", "22 00 00 01", "33000002", "Imaginaire", "Cahiers fictifs", "admin-reprise@"
    };

    @TempDir
    Path folder;

    @Test
    @DisplayName("US2-3 : aucune valeur ne sort, en échec comme en réussite, pas même dans le journal de la base")
    void noValueLeaks(CapturedOutput output) throws Exception {
        var url = readyDatabase();
        var start = output.getAll().length();
        new SampleWorkbooks().write(folder);
        // La base refuse une ligne : son message d'erreur cite normalement toutes les valeurs.
        execute(url, "alter table member add constraint refuse_test check (member_number <> 2)");

        assertThat(importData(url, folder, "--apply")).isEqualTo(2);
        assertThat(contents(url)).isEqualTo(EMPTY);
        execute(url, "alter table member drop constraint refuse_test");
        assertThat(importData(url, folder, "--apply")).isZero();

        assertThat(output.getAll().substring(start))
                .contains("rien n'a été enregistré", "Chargement réussi")
                .doesNotContain(SECRETS);
        assertThat(POSTGRES.getLogs()).contains("refuse_test").doesNotContain("Fictif", "33000002");
    }
}
