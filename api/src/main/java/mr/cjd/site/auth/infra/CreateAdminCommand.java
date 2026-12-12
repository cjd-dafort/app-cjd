package mr.cjd.site.auth.infra;

import jakarta.validation.Validator;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import java.io.PrintStream;
import java.time.Clock;
import java.util.List;
import mr.cjd.site.CjdApplication;
import mr.cjd.site.auth.domain.Role;
import mr.cjd.site.auth.domain.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ExitCodeGenerator;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * SPEC 012, FR-024 et FR-025 : {@code docker compose run --rm api create-admin <email> [nom]}.
 *
 * <p>Crée un compte actif au rôle Administrateur, qui se connecte ensuite par lien magique (SPEC 001). Utilisable à
 * tout moment (secours si plus aucun administrateur ne peut se connecter : l'accès au serveur vaut autorisation). Une
 * adresse déjà connue n'est jamais modifiée. Aucun e-mail n'est envoyé ; rien de secret n'est affiché.
 */
@Component
@ConditionalOnProperty(name = "cjd.command", havingValue = "create-admin")
class CreateAdminCommand implements ApplicationRunner, ExitCodeGenerator {

    /** Mêmes règles d'adresse que l'invitation (SPEC 001). */
    record Address(@NotBlank @Email String email) {}

    private final UserRepository users;
    private final Validator validator;
    private final Clock clock;
    private final String adminUrl;
    private final PrintStream out = System.out;
    private int exitCode = CjdApplication.EXIT_FAILURE;

    CreateAdminCommand(
            UserRepository users, Validator validator, Clock clock, @Value("${cjd.admin-url}") String adminUrl) {
        this.users = users;
        this.validator = validator;
        this.clock = clock;
        this.adminUrl = adminUrl;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments arguments) {
        List<String> args = arguments.getNonOptionArgs();
        String email = args.isEmpty() ? "" : User.normalize(args.get(0));
        if (!validator.validate(new Address(email)).isEmpty()) {
            out.println("Adresse e-mail invalide. Usage : create-admin <email> [nom]");
            exitCode = CjdApplication.EXIT_USAGE;
            return;
        }

        var existing = users.findByEmail(email);
        if (existing.isPresent()) {
            var user = existing.get();
            out.printf(
                    "Un compte existe déjà pour %s (rôle %s, statut %s) : rien n'a été modifié.%n",
                    masked(email), user.getRole(), user.getStatus());
            exitCode = CjdApplication.EXIT_OK;
            return;
        }

        String name = args.size() > 1 && !args.get(1).isBlank() ? args.get(1) : email.substring(0, email.indexOf('@'));
        users.save(User.active(email, name, Role.ADMIN, clock.instant()));
        out.printf("Compte administrateur créé pour %s. Connexion : %s (lien par e-mail).%n", masked(email), adminUrl);
        exitCode = CjdApplication.EXIT_OK;
    }

    /**
     * Adresse masquée pour la sortie de la commande, gardée 30 jours dans journald (FR-023) : première lettre et
     * domaine, assez pour reconnaître le compte sans recopier l'adresse.
     */
    static String masked(String email) {
        int at = email.indexOf('@');
        return at <= 0 ? "***" : email.charAt(0) + "***" + email.substring(at);
    }

    @Override
    public int getExitCode() {
        return exitCode;
    }
}
