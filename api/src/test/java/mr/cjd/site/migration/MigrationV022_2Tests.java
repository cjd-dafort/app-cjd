package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThat;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** SPEC 007.2 : V022.2 vide les rattachements orphelins avant de poser la référence vers le partenaire. */
class MigrationV022_2Tests {

    @Test
    void orphanPartnerReferencesAreClearedThenTheGrantIsKept() {
        try (var postgres = new PostgreSQLContainer("postgres:18")) {
            postgres.start();
            var jdbc = new JdbcTemplate(
                    new DriverManagerDataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()));
            var flyway = Flyway.configure()
                    .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                    .locations("classpath:db/migration");
            flyway.target("15").load().migrate();
            jdbc.update("insert into users (id, email, name, role, status, created_at, updated_at) values"
                    + " ('00000000-0000-7000-8000-000000000001', 'admin@exemple.test', 'Admin', 'ADMIN', 'ACTIVE',"
                    + " now(), now())");
            jdbc.update("insert into grant_funding (id, funder, title, granted_amount, start_date, end_date,"
                    + " partner_id, status, created_by, created_at) values"
                    + " ('00000000-0000-7000-8000-0000000000a1', 'Fondation', 'Soutien', 1, '2026-09-01',"
                    + " '2027-08-31', '00000000-0000-7000-8000-0000000000ff', 'ONGOING',"
                    + " '00000000-0000-7000-8000-000000000001', now())");

            flyway.target("latest").load().migrate();

            assertThat(jdbc.queryForMap("select funder, partner_id from grant_funding"))
                    .containsEntry("funder", "Fondation")
                    .containsEntry("partner_id", null);
        }
    }
}
