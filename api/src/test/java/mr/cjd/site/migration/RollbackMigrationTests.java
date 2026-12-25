package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.exception.FlywayValidateException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.ClassPathResource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * SPEC 012 et 024, retour arrière : la version N-1 redémarre sur une base déjà migrée par la version N, même quand la
 * migration de N a un numéro inférieur à la dernière connue de N-1 (livraison hors ordre, cas réel de V011.1).
 */
class RollbackMigrationTests {

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");

    static {
        POSTGRES.start();
    }

    private static Flyway flyway(String... locations) throws IOException {
        var environment = new StandardEnvironment();
        new YamlPropertySourceLoader()
                .load("application", new ClassPathResource("application.yml"))
                .forEach(environment.getPropertySources()::addLast);
        var patterns = Binder.get(environment)
                .bind("spring.flyway.ignore-migration-patterns", String[].class)
                .orElse(new String[] {"*:future"}); // défaut de Flyway
        return Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations(locations)
                .outOfOrder(true)
                .ignoreMigrationPatterns(patterns)
                .load();
    }

    @Test
    @DisplayName("la version précédente démarre malgré une migration hors ordre qu'elle ne connaît pas")
    void previousVersionStartsAfterOutOfOrderMigration(@TempDir Path newerVersion) throws IOException {
        Files.writeString(newerVersion.resolve("V011_99__newer_version.sql"), "CREATE TABLE newer_version (id int);");
        flyway("classpath:db/migration", "filesystem:" + newerVersion).migrate();

        var result = flyway("classpath:db/migration").migrate();

        assertThat(result.success).isTrue();
        assertThat(result.migrationsExecuted).isZero();
    }

    @Test
    @DisplayName("une migration déjà appliquée puis modifiée reste refusée")
    void modifiedMigrationIsStillRejected(@TempDir Path migrations) throws IOException {
        var file = migrations.resolve("V900__modified.sql");
        Files.writeString(file, "CREATE TABLE modified_migration (id int);");
        flyway("classpath:db/migration", "filesystem:" + migrations).migrate();
        Files.writeString(file, "CREATE TABLE modified_migration (id bigint);");

        var flyway = flyway("classpath:db/migration", "filesystem:" + migrations);

        assertThatThrownBy(flyway::migrate)
                .isInstanceOf(FlywayValidateException.class)
                .hasMessageContaining("checksum mismatch");
    }
}
