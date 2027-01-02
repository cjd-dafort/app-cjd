package mr.cjd.site;

import java.util.Arrays;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;

/**
 * API du site et du backoffice du C.J.D.
 *
 * <p>Monolithe modulaire (ADR-0001) : chaque sous-package direct est un module Spring Modulith
 * (auth, settings, media, content, team, messages, dashboard, publicsite, common).
 *
 * <p>SPEC 012 : l'image sert aussi deux commandes d'exploitation, lancées par {@code docker compose run --rm api
 * <commande>} : {@code migrate} (migrations Flyway seules, avant une bascule) et {@code create-admin <email> [nom]} ; la SPEC 038
 * ajoute {@code import-club-data} (recette seulement).
 */
@SpringBootApplication
public class CjdApplication {

    /** Commandes reconnues en premier argument (glossaire : « migrate », « create-admin », « import-club-data »). */
    static final Set<String> COMMANDS = Set.of("migrate", "create-admin", "import-club-data");

    /** Codes retour des commandes (contracts/commands.md). */
    public static final int EXIT_OK = 0;

    public static final int EXIT_USAGE = 1;
    public static final int EXIT_FAILURE = 2;

    public static void main(String[] args) {
        if (args.length > 0 && COMMANDS.contains(args[0])) {
            System.exit(runCommand(args));
        }
        SpringApplication.run(CjdApplication.class, args);
    }

    /**
     * Exécute une commande d'exploitation et renvoie son code retour, sans quitter la JVM (testable).
     *
     * <p>Le contexte est celui de production (la sécurité et les sessions en font partie), mais sans tâches planifiées
     * et avec un serveur web lié à 127.0.0.1 sur un port libre : rien n'est joignable de l'extérieur, et le contexte se
     * ferme dès la commande finie. Flyway s'exécute au démarrage (c'est toute la
     * commande {@code migrate}) ; la commande choisie est un {@code ApplicationRunner} activé par {@code cjd.command}
     * et qui fournit son code par {@code ExitCodeGenerator}. Un échec du démarrage (migration en erreur, base
     * injoignable) donne {@link #EXIT_FAILURE}.
     */
    public static int runCommand(String[] args) {
        String command = args[0];
        // Passés en arguments de ligne de commande, et non en propriétés par défaut : ces dernières ont la priorité la
        // plus basse et seraient écrasées par application.yml (server.port: 8080), d'où un échec « adresse déjà
        // utilisée » quand l'API tourne déjà sur la machine.
        String[] forced = {
            "--cjd.command=" + command,
            "--cjd.scheduling.enabled=false",
            "--server.address=127.0.0.1",
            "--server.port=0"
        };
        String[] rest = Stream.concat(Arrays.stream(args, 1, args.length), Arrays.stream(forced))
                .toArray(String[]::new);
        try {
            var context = new SpringApplicationBuilder(CjdApplication.class).run(rest);
            return SpringApplication.exit(context);
        } catch (RuntimeException e) {
            System.err.println("Échec de la commande « " + command + " » : " + rootMessage(e));
            return EXIT_FAILURE;
        }
    }

    private static String rootMessage(Throwable e) {
        Throwable cause = e;
        while (cause.getCause() != null && cause.getCause() != cause) {
            cause = cause.getCause();
        }
        return cause.getMessage() == null ? cause.getClass().getSimpleName() : cause.getMessage();
    }
}
