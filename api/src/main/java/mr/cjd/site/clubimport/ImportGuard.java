package mr.cjd.site.clubimport;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

/**
 * SPEC 038, FR-017 : la reprise n'est admise que sous les profils {@code staging} et {@code dev}. Liste fermée, et profil
 * obligatoire : une production mal configurée est refusée aussi. S'exécute avant la création du contexte, donc avant toute
 * connexion à la base.
 */
public class ImportGuard implements EnvironmentPostProcessor, Ordered {

    static final String COMMAND = "import-club-data";

    private static final Set<String> ALLOWED = Set.of("dev", "staging");

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        if (!COMMAND.equals(environment.getProperty("cjd.command"))) {
            return;
        }
        var profiles = List.of(environment.getActiveProfiles());
        // Le profil du serveur compte même si un argument de la commande le remplace.
        var server = environment.getProperty("SPRING_PROFILES_ACTIVE", "");
        if (profiles.isEmpty()
                || !ALLOWED.containsAll(profiles)
                || server.toLowerCase(Locale.ROOT).contains("prod")) {
            throw new ImportRefusedException("Import refusé hors de la recette : seuls les profils staging et dev"
                    + " l'admettent (SPEC 038, FR-017)");
        }
        // Hibernate journalise le détail d'une contrainte violée, donc la ligne refusée, avec ses valeurs (R-10).
        environment
                .getPropertySources()
                .addFirst(new MapPropertySource("clubImport", Map.of("logging.level.org.hibernate", "OFF")));
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }
}
