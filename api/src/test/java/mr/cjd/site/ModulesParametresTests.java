package mr.cjd.site;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

/** Le module `parametres` n'offre aux autres modules que son package `api` (ADR-0001). */
class ModulesParametresTests {

    private final ApplicationModules modules = ApplicationModules.of(CjdApplication.class);

    @Test
    void parametresExposeUneInterfaceNommeeApiEtMediasAussi() {
        for (var nom : new String[] {"parametres", "medias", "auth"}) {
            var module = modules.getModuleByName(nom).orElseThrow();
            assertThat(module.getNamedInterfaces().stream().map(i -> i.getName()))
                    .as(nom)
                    .contains("api");
        }
    }

    @Test
    void messagesEtTableauDeBordPeuventDependreDeParametresMaisPasDeSonInterieur() {
        modules.verify(); // casse si un module importe parametres.domaine / infra / web
        var parametres = modules.getModuleByName("parametres").orElseThrow();
        assertThat(parametres.getBasePackage().getName()).isEqualTo("mr.cjd.site.parametres");
    }
}
