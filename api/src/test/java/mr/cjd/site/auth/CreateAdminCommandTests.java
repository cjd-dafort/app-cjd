package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import mr.cjd.site.CjdApplication;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * SPEC 012, US4 : commande « create-admin » (FR-024, FR-025, scénarios US4-3 à US4-5).
 *
 * <p>La commande est lancée comme en production ({@code docker compose run --rm api create-admin …}) : même point
 * d'entrée que {@code main}, sans serveur web ni tâches planifiées, avec un code retour.
 */
@Testcontainers
@ExtendWith(OutputCaptureExtension.class)
class CreateAdminCommandTests {

    @Container
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:18");

    private int run(String... commandArgs) {
        List<String> args = new ArrayList<>(List.of(commandArgs));
        args.add("--spring.datasource.url=" + postgres.getJdbcUrl());
        args.add("--spring.datasource.username=" + postgres.getUsername());
        args.add("--spring.datasource.password=" + postgres.getPassword());
        return CjdApplication.runCommand(args.toArray(String[]::new));
    }

    private record Account(String name, String role, String status) {}

    private Optional<Account> account(String email) throws SQLException {
        try (Connection connection = DriverManager.getConnection(
                        postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
                var statement = connection.prepareStatement("select name, role, status from users where email = ?")) {
            statement.setString(1, email);
            try (var result = statement.executeQuery()) {
                return result.next()
                        ? Optional.of(new Account(result.getString(1), result.getString(2), result.getString(3)))
                        : Optional.empty();
            }
        }
    }

    private void sql(String update) throws SQLException {
        try (Connection connection = DriverManager.getConnection(
                        postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
                var statement = connection.createStatement()) {
            statement.executeUpdate(update);
        }
    }

    @Test
    @DisplayName("US4-3 : une adresse inconnue donne un compte administrateur actif, adresse normalisée")
    void createsActiveAdminWithNormalizedEmail(CapturedOutput output) throws Exception {
        assertThat(run("create-admin", "  Presidente@Exemple.TEST ")).isZero();

        assertThat(account("presidente@exemple.test")).contains(new Account("presidente", "ADMIN", "ACTIVE"));
        assertThat(output.getOut())
                .contains("Compte administrateur créé pour p***@exemple.test")
                .doesNotContain("presidente@"); // FR-023 : la sortie va dans journald
    }

    @Test
    @DisplayName("FR-024 : le second argument donne le nom du compte")
    void usesSecondArgumentAsName() throws Exception {
        assertThat(run("create-admin", "tresoriere@exemple.test", "Mariem")).isZero();

        assertThat(account("tresoriere@exemple.test")).contains(new Account("Mariem", "ADMIN", "ACTIVE"));
    }

    @Test
    @DisplayName("US4-4 : une adresse déjà connue n'est pas modifiée (ni rôle ni statut), sans doublon")
    void leavesExistingAccountUntouched(CapturedOutput output) throws Exception {
        assertThat(run("create-admin", "editeur@exemple.test")).isZero();
        sql("update users set role = 'EDITOR', status = 'DISABLED' where email = 'editeur@exemple.test'");

        assertThat(run("create-admin", "Editeur@Exemple.test")).isZero();

        assertThat(account("editeur@exemple.test")).contains(new Account("editeur", "EDITOR", "DISABLED"));
        assertThat(output.getOut())
                .contains("Un compte existe déjà pour e***@exemple.test (rôle EDITOR, statut DISABLED)")
                .contains("rien n'a été modifié");
    }

    @Test
    @DisplayName("US4-5 : une adresse mal formée ou absente ne crée rien (code 1)")
    void rejectsInvalidEmail(CapturedOutput output) throws Exception {
        assertThat(run("create-admin", "pas-une-adresse")).isEqualTo(1);
        assertThat(run("create-admin")).isEqualTo(1);

        assertThat(account("pas-une-adresse")).isEmpty();
        assertThat(output.getOut()).contains("Adresse e-mail invalide. Usage : create-admin <email> [nom]");
    }

    @Test
    @DisplayName("FR-025 : la sortie ne contient ni secret ni jeton de connexion")
    void printsNoSecret(CapturedOutput output) throws Exception {
        assertThat(run("create-admin", "secretaire@exemple.test")).isZero();

        assertThat(output.getAll())
                .doesNotContainIgnoringCase("password=")
                .doesNotContainIgnoringCase("token=")
                .doesNotContainIgnoringCase("jeton");
    }
}
