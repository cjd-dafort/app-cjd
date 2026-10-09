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
class ModulesContentTests {

    private final ApplicationModules modules = ApplicationModules.of(CjdApplication.class);

    @Test
    void contentDependsOnlyOnCommonMediaAndAuth() {
        var content = modules.getModuleByName("content").orElseThrow();

        var dependencies = content.getDirectDependencies(modules)
                .uniqueModules()
                .map(m -> m.getIdentifier().toString())
                .collect(Collectors.toSet());

        assertThat(dependencies).isSubsetOf(Set.of("common", "media", "auth"));
    }

    @Test
    void mediaDoesNotDependOnContent() {
        var media = modules.getModuleByName("media").orElseThrow();

        var dependencies = media.getDirectDependencies(modules)
                .uniqueModules()
                .map(m -> m.getIdentifier().toString())
                .collect(Collectors.toSet());

        assertThat(dependencies).doesNotContain("content");
    }

    @Test
    void moduleBoundariesAreRespected() {
        modules.verify();
    }
}
