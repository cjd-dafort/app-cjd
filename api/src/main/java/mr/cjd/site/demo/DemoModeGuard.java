package mr.cjd.site.demo;

import java.util.Arrays;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;

/**
 * SPEC 025, FR-005 : refuse le démarrage si le mode démonstration est demandé hors des profils qui l'admettent :
 * {@code dev}, {@code staging}, ou aucun profil (poste local, tests). Liste fermée : un profil mal nommé
 * ({@code production}, {@code PROD}…) est refusé comme {@code prod}. S'exécute
 * avant la création du contexte, donc avant toute connexion à la base, et après la lecture de la configuration (les
 * profils et {@code CJD_DEMO_MODE} sont alors connus).
 */
public class DemoModeGuard implements EnvironmentPostProcessor, Ordered {

    static final String MESSAGE = "Mode démonstration refusé sous le profil prod (SPEC 025, FR-005)";

    static final java.util.Set<String> ALLOWED = java.util.Set.of("dev", "staging");

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        boolean demo = environment.getProperty("cjd.demo.mode", Boolean.class, false);
        if (!demo) {
            return;
        }
        var profiles = Arrays.asList(environment.getActiveProfiles());
        if (profiles.contains("prod")) {
            throw new IllegalStateException(MESSAGE);
        }
        var refused = profiles.stream().filter(p -> !ALLOWED.contains(p)).toList();
        if (!refused.isEmpty()) {
            throw new IllegalStateException("Mode démonstration refusé sous le profil " + String.join(", ", refused)
                    + " : seuls dev et staging l'admettent (SPEC 025, FR-005)");
        }
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }
}
