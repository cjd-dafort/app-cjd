package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** SPEC 015.1, T002 : V022.5 garde les subventions existantes et accepte encore les écritures de la version N-1. */
class MigrationV022GrantTests {

    /** Insertion telle que l'écrit la version précédente : sans les nouvelles colonnes. */
    private static void insertAsPreviousVersion(JdbcTemplate jdbc, String id, String status) {
        jdbc.update(
                "insert into grant_funding (id, funder, title, granted_amount, start_date, end_date, status,"
                        + " created_by, created_at) values (?::uuid, 'Fondation', 'Soutien', 1, '2026-09-01',"
                        + " '2027-08-31', ?, '00000000-0000-7000-8000-000000000001', now())",
                id,
                status);
    }

    @Test
    void existingGrantsAreUnchangedAndPreviousVersionCanStillWrite() {
        try (var postgres = new PostgreSQLContainer("postgres:18")) {
            postgres.start();
            var jdbc = new JdbcTemplate(
                    new DriverManagerDataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()));
            var flyway = Flyway.configure()
                    .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                    .locations("classpath:db/migration");
            flyway.target("22.4").load().migrate();
            jdbc.update("insert into users (id, email, name, role, status, created_at, updated_at) values"
                    + " ('00000000-0000-7000-8000-000000000001', 'admin@exemple.test', 'Admin', 'ADMIN', 'ACTIVE',"
                    + " now(), now())");
            insertAsPreviousVersion(jdbc, "00000000-0000-7000-8000-0000000000a1", "ONGOING");
            insertAsPreviousVersion(jdbc, "00000000-0000-7000-8000-0000000000a2", "CLOSED");
            var before = jdbc.queryForList("select * from grant_funding order by id");

            flyway.target("latest").load().migrate();

            var after = jdbc.queryForList("select * from grant_funding order by id");
            assertThat(after)
                    .hasSize(2)
                    .allSatisfy(row ->
                            assertThat(row).containsEntry("title_ar", null).containsEntry("awaiting_start", false));
            for (int i = 0; i < before.size(); i++) {
                assertThat(after.get(i)).containsAllEntriesOf(before.get(i));
            }

            insertAsPreviousVersion(jdbc, "00000000-0000-7000-8000-0000000000a3", "ONGOING");
            assertThat(jdbc.queryForObject(
                            "select count(*) from grant_funding where not awaiting_start", Integer.class))
                    .isEqualTo(3);

            jdbc.update("update grant_funding set title_ar = ?", "د".repeat(140));
            for (var invalid : new String[] {" ", "د".repeat(141)}) {
                assertThatThrownBy(() -> jdbc.update("update grant_funding set title_ar = ?", invalid))
                        .isInstanceOf(DataIntegrityViolationException.class);
            }
            // La base refuse toujours un statut que la version N-1 ne saurait pas lire (R-01).
            assertThatThrownBy(() -> jdbc.update("update grant_funding set status = 'GRANTED'"))
                    .isInstanceOf(DataIntegrityViolationException.class);
        }
    }
}
