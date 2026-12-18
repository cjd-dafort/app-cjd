package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThat;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * V016 (SPEC 003.1) sur une base remplie au niveau V015 : colonnes du cadrage « mise en avant » ajoutées, recadrage 3:2
 * d'une accroche remis à NULL (16:9 désormais), recadrage d'une action conservé.
 */
class MigrationV016Tests {

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");

    static {
        POSTGRES.start();
    }

    private static Flyway flyway(String target) {
        return Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .target(target)
                .load();
    }

    @Test
    void heroCropIsResetAndFeaturedColumnsAreAdded() {
        var jdbc = new JdbcTemplate(
                new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()));
        flyway("15").migrate();
        jdbc.update("insert into users (id, email, name, role, status, created_at, updated_at) values"
                + " ('00000000-0000-7000-8000-000000000001', 'a@cjd.local', 'A', 'ADMIN', 'ACTIVE', now(), now())");
        for (var row : new String[][] {{"b1", "HERO"}, {"b2", "ACTION"}}) {
            jdbc.update(
                    "insert into media (id, original_name, type_mime, slot, width, height, weight, original_key, crop,"
                            + " variants, uploaded_by, created_at, updated_at, updated_by) values"
                            + " (?::uuid, 'p.jpg', 'image/jpeg', ?, 1200, 800, 1000, 'private/2026/10/x.jpg',"
                            + " '{\"x\":0,\"y\":0,\"w\":900,\"h\":600}', '[]',"
                            + " '00000000-0000-7000-8000-000000000001', now(), now(),"
                            + " '00000000-0000-7000-8000-000000000001')",
                    "00000000-0000-7000-8000-0000000000" + row[0],
                    row[1]);
        }

        flyway("latest").migrate();

        assertThat(jdbc.queryForObject("select crop::text from media where slot = 'HERO'", String.class))
                .isNull();
        assertThat(jdbc.queryForObject("select crop::text from media where slot = 'ACTION'", String.class))
                .contains("\"w\": 900");
        assertThat(jdbc.queryForList("select featured_variants::text from media", String.class))
                .containsOnly("[]");
        assertThat(jdbc.queryForList("select featured_crop from media", Object.class))
                .containsOnlyNulls();
    }
}
