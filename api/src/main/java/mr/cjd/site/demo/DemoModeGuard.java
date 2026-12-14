package mr.cjd.site.demo;

import java.util.Arrays;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;

/**
 * SPEC 025, FR-005 : refuse le démarrage si le mode démonstration est demandé sous le profil {@code prod}. S'exécute
 * avant la création du contexte, donc avant toute connexion à la base, et après la lecture de la configuration (les
 * profils et {@code CJD_DEMO_MODE} sont alors connus).
 */
public class DemoModeGuard implements EnvironmentPostProcessor, Ordered {

    static final String MESSAGE = "Mode démonstration refusé sous le profil prod (SPEC 025, FR-005)";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        boolean demo = environment.getProperty("cjd.demo.mode", Boolean.class, false);
        boolean prod = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        if (demo && prod) {
            throw new IllegalStateException(MESSAGE);
        }
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }
}
