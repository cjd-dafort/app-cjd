package mr.cjd.site;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

/** Le module `medias` ne dépend que de `commun` et `auth` ; les autres n'utilisent que son `api` (ADR-0001, plan.md). */
class ModulesMediasTests {

    private final ApplicationModules modules = ApplicationModules.of(CjdApplication.class);

    @Test
    void mediasNeDependQueDeCommunEtAuth() {
        var medias = modules.getModuleByName("medias").orElseThrow();

        var dependances = medias.getDirectDependencies(modules)
                .uniqueModules()
                .map(m -> m.getIdentifier().toString())
                .collect(Collectors.toSet());

        assertThat(dependances).isSubsetOf(Set.of("commun", "auth"));
    }

    @Test
    void mediasExposeSonApiEtRienDAutre() {
        var medias = modules.getModuleByName("medias").orElseThrow();

        assertThat(medias.getNamedInterfaces().stream().map(i -> i.getName())).contains("api");
        modules.verify(); // casse si un module importe medias.domaine / infra / web
    }
}
