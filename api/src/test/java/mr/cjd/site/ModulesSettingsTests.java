package mr.cjd.site;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

/** Le module `parametres` n'offre aux autres modules que son package `api` (ADR-0001). */
class ModulesSettingsTests {

    private final ApplicationModules modules = ApplicationModules.of(CjdApplication.class);

    @Test
    void settingsExposesNamedApiInterfaceAndMediaToo() {
        for (var name : new String[] {"settings", "media", "auth"}) {
            var module = modules.getModuleByName(name).orElseThrow();
            assertThat(module.getNamedInterfaces().stream().map(i -> i.getName()))
                    .as(name)
                    .contains("api");
        }
    }

    @Test
    void messagesAndDashboardMayDependOnSettingsButNotItsInternals() {
        modules.verify(); // casse si un module importe parametres.domaine / infra / web
        var settings = modules.getModuleByName("settings").orElseThrow();
        assertThat(settings.getBasePackage().getName()).isEqualTo("mr.cjd.site.settings");
    }
}
