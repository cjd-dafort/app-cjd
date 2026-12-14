package mr.cjd.site.demo;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.CjdApplication;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.mock.env.MockEnvironment;

/** SPEC 025, US2-2 et FR-005 : le mode démonstration est refusé sous le profil « prod ». */
class DemoModeGuardTests {

    @Test
    @DisplayName("US2-2 : profil prod + mode démonstration → refus au démarrage, avant tout accès à la base")
    void refusesDemoModeUnderProd() {
        // Base injoignable : le refus doit venir avant toute connexion.
        assertThatThrownBy(() -> new SpringApplicationBuilder(CjdApplication.class)
                        .profiles("prod")
                        .run(
                                "--cjd.demo.mode=true",
                                "--spring.main.web-application-type=none",
                                "--spring.datasource.url=jdbc:postgresql://127.0.0.1:1/absent"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage(DemoModeGuard.MESSAGE);
    }

    @Test
    @DisplayName("FR-002 : le mode démonstration est admis sous staging, sous dev et sans profil")
    void allowsDemoModeUnderStagingAndDev() {
        for (var profile : new String[] {"staging", "dev", null}) {
            var environment = new MockEnvironment().withProperty("cjd.demo.mode", "true");
            if (profile != null) {
                environment.setActiveProfiles(profile);
            }
            assertThatCode(() -> new DemoModeGuard().postProcessEnvironment(environment, new SpringApplication()))
                    .doesNotThrowAnyException();
        }
    }

    @Test
    @DisplayName("FR-005 : un profil hors liste (production, PROD…) est refusé comme prod")
    void refusesUnknownProfile() {
        for (var profile : new String[] {"production", "PROD", "preprod"}) {
            var environment = new MockEnvironment().withProperty("cjd.demo.mode", "true");
            environment.setActiveProfiles(profile);
            assertThatThrownBy(() -> new DemoModeGuard().postProcessEnvironment(environment, new SpringApplication()))
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining(profile);
        }
    }

    @Test
    @DisplayName(
            "FR-005 : les commandes migrate et create-admin sont aussi refusées sous prod avec le mode démonstration")
    void commandsRefusedUnderProd() {
        for (var command : new String[] {"migrate", "create-admin"}) {
            int code = CjdApplication.runCommand(new String[] {
                command,
                "--spring.profiles.active=prod",
                "--cjd.demo.mode=true",
                "--spring.datasource.url=jdbc:postgresql://127.0.0.1:1/absent"
            });
            org.assertj.core.api.Assertions.assertThat(code).isEqualTo(CjdApplication.EXIT_FAILURE);
        }
    }

    @Test
    @DisplayName("US2-1 : sous prod sans mode démonstration, la garde laisse démarrer")
    void prodWithoutDemoModeStarts() {
        var environment = new MockEnvironment();
        environment.setActiveProfiles("prod");
        assertThatCode(() -> new DemoModeGuard().postProcessEnvironment(environment, new SpringApplication()))
                .doesNotThrowAnyException();
    }
}
