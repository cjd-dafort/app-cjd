package mr.cjd.site.clubimport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.CjdApplication;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.env.MockEnvironment;

/** SPEC 038, US2-1 et FR-017 : profils admis. */
@ExtendWith(OutputCaptureExtension.class)
class ImportGuardTests {

    private static void check(String command, String profiles) {
        var environment = new MockEnvironment().withProperty("cjd.command", command);
        if (!profiles.isEmpty()) {
            environment.setActiveProfiles(profiles.split(","));
        }
        new ImportGuard().postProcessEnvironment(environment, null);
    }

    @ParameterizedTest
    @ValueSource(strings = {"prod", "", "production", "staging,prod", "PROD"})
    @DisplayName("Refusé en production, sans profil et sous un profil inconnu")
    void refusedElsewhere(String profiles) {
        assertThatThrownBy(() -> check("import-club-data", profiles))
                .isInstanceOf(ImportRefusedException.class)
                .hasMessageContaining("FR-017");
    }

    @ParameterizedTest
    @ValueSource(strings = {"dev", "staging"})
    @DisplayName("Admis en recette et sur un poste de développement ; les autres commandes ne sont pas concernées")
    void allowedOnStaging(String profile) {
        assertThatCode(() -> check("import-club-data", profile)).doesNotThrowAnyException();
        assertThatCode(() -> check("migrate", "prod")).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Un argument ne fait pas passer une production pour la recette")
    void argumentDoesNotHideProduction() {
        var environment = new MockEnvironment()
                .withProperty("cjd.command", "import-club-data")
                .withProperty("SPRING_PROFILES_ACTIVE", "prod");
        environment.setActiveProfiles("staging");
        assertThatThrownBy(() -> new ImportGuard().postProcessEnvironment(environment, null))
                .isInstanceOf(ImportRefusedException.class);
    }

    @Test
    @DisplayName("US2-1 : en production, la commande s'arrête avant toute connexion à la base et dit pourquoi")
    void stopsBeforeAnyConnection(CapturedOutput output) {
        int code = CjdApplication.runCommand(new String[] {
            "import-club-data",
            "/absent",
            "--author=a@exemple.test",
            "--apply",
            "--spring.profiles.active=prod",
            "--spring.datasource.url=jdbc:postgresql://127.0.0.1:1/absente"
        });
        assertThat(code).isEqualTo(2);
        assertThat(output.getErr()).contains("Import refusé hors de la recette");
    }
}
