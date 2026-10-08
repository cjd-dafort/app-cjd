package mr.cjd.site;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.docs.Documenter;

/** ADR-0001 : casse la construction si un module utilise l'intérieur d'un autre. */
class ModulesTests {

    private final ApplicationModules modules = ApplicationModules.of(CjdApplication.class);

    @Test
    void lesFrontieresDesModulesSontRespectees() {
        modules.verify();
    }

    @Test
    void genereLaDocumentationDesModules() {
        new Documenter(modules).writeDocumentation();
    }
}
