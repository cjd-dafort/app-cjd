package mr.cjd.site;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

/**
 * Le module `contenus` ne dépend que de `commun`, `medias` et `auth`, et seulement de leur `api` ; `medias` ne dépend
 * toujours pas de `contenus` (ADR-0001, plan.md R-10).
 */
class ModulesContenusTests {

    private final ApplicationModules modules = ApplicationModules.of(CjdApplication.class);

    @Test
    void contenusNeDependQueDeCommunMediasEtAuth() {
        var contenus = modules.getModuleByName("contenus").orElseThrow();

        var dependances = contenus.getDirectDependencies(modules)
                .uniqueModules()
                .map(m -> m.getIdentifier().toString())
                .collect(Collectors.toSet());

        assertThat(dependances).isSubsetOf(Set.of("commun", "medias", "auth"));
    }

    @Test
    void mediasNeDependPasDeContenus() {
        var medias = modules.getModuleByName("medias").orElseThrow();

        var dependances = medias.getDirectDependencies(modules)
                .uniqueModules()
                .map(m -> m.getIdentifier().toString())
                .collect(Collectors.toSet());

        assertThat(dependances).doesNotContain("contenus");
    }

    @Test
    void lesFrontieresDesModulesSontRespectees() {
        modules.verify();
    }
}
