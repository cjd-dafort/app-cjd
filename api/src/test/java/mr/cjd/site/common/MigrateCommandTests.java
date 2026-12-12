package mr.cjd.site.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.DriverManager;
import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.CjdApplication;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * SPEC 012, FR-009 et US1-3 : commande « migrate », lancée par deploy.sh avec la nouvelle image avant la bascule.
 * Toutes les migrations en attente passent dans une transaction : une seule en échec n'en laisse aucune.
 */
@Testcontainers
class MigrateCommandTests {

    @Container
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:18");

    private int migrate(String... extraArgs) {
        List<String> args = new ArrayList<>(List.of("migrate"));
        args.add("--spring.datasource.url=" + postgres.getJdbcUrl());
        args.add("--spring.datasource.username=" + postgres.getUsername());
        args.add("--spring.datasource.password=" + postgres.getPassword());
        args.addAll(List.of(extraArgs));
        return CjdApplication.runCommand(args.toArray(String[]::new));
    }

    private List<String> appliedVersions() throws Exception {
        try (var connection = DriverManager.getConnection(
                        postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
                var result = connection
                        .createStatement()
                        .executeQuery(
                                "select version from flyway_schema_history where success order by installed_rank")) {
            List<String> versions = new ArrayList<>();
            while (result.next()) {
                versions.add(result.getString(1));
            }
            return versions;
        }
    }

    private boolean tableExists(String name) throws Exception {
        try (var connection = DriverManager.getConnection(
                        postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
                var statement = connection.prepareStatement("select to_regclass(?) is not null")) {
            statement.setString(1, name);
            try (var result = statement.executeQuery()) {
                result.next();
                return result.getBoolean(1);
            }
        }
    }

    @Test
    @DisplayName("US1-3 : une migration en échec n'en laisse aucune appliquée (code 2), puis la base à jour donne 0")
    void failedMigrationLeavesSchemaUnchanged() throws Exception {
        assertThat(migrate()).isZero();
        List<String> before = appliedVersions();
        assertThat(before).isNotEmpty();

        assertThat(migrate("--spring.flyway.locations=classpath:db/migration,classpath:db/broken-migration"))
                .isEqualTo(CjdApplication.EXIT_FAILURE);

        assertThat(appliedVersions()).isEqualTo(before);
        assertThat(tableExists("deploy_probe")).isFalse();

        assertThat(migrate()).as("base déjà à jour").isZero();
    }
}
