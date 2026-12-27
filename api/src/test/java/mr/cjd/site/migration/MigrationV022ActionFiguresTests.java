package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** V022_6 (SPEC 006.3, SC-005) : les résultats existants gardent leur valeur affichée ; N-1 et N écrivent sans conflit. */
class MigrationV022ActionFiguresTests {

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");
    static final String ID = "00000000-0000-7000-8000-000000000001";

    static {
        POSTGRES.start();
    }

    private final JdbcTemplate jdbc = new JdbcTemplate(
            new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()));

    private static void migrate(String target) {
        Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .target(target)
                .load()
                .migrate();
    }

    private void insertOld(int position, int admitted, int total) {
        jdbc.update(
                "insert into action_result (action_id, position, admitted, total) values (?::uuid, ?, ?, ?)",
                ID,
                position,
                admitted,
                total);
    }

    private String value(int position) {
        return jdbc.queryForObject("select value from action_result where position = ?", String.class, position);
    }

    @Test
    void existingResultsBecomeFiguresAndBothVersionsCanWrite() {
        migrate("022.5");
        jdbc.update(
                "insert into action (id, draft_school_year, status, created_at) values (?::uuid, 2025, 'DRAFT', now())",
                ID);
        insertOld(0, 11, 34);
        insertOld(1, 23, 23);

        migrate("022.6");

        assertThat(value(0)).isEqualTo("11 / 34");
        assertThat(value(1)).isEqualTo("23");

        // L'ancienne API ajoute puis modifie une ligne.
        insertOld(2, 1, 2);
        assertThat(value(2)).isEqualTo("1 / 2");
        jdbc.update("update action_result set admitted = 2, total = 2 where position = 2");
        assertThat(value(2)).isEqualTo("2");

        // La nouvelle API modifie la valeur : les anciennes colonnes ne mentent pas.
        jdbc.update("update action_result set value = '85 %' where position = 0");
        assertThat(value(0)).isEqualTo("85 %");
        assertThat(jdbc.queryForObject("select admitted from action_result where position = 0", Integer.class))
                .isNull();

        assertThatThrownBy(() -> jdbc.update(
                        "insert into action_result (action_id, position, value) values (?::uuid, 3, ' ')", ID))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("insert into action_result (action_id, position) values (?::uuid, 3)", ID))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
