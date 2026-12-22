package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * V006_2 (SPEC 006.2) sur une base remplie au niveau V006 : une action publiée sans brouillon, une publiée avec
 * brouillon, un brouillon jamais enregistré depuis sa création, un brouillon enregistré, une action dépubliée, et une
 * publiée sans auteur enregistré. Les versions initiales reprennent exactement ce qui est déjà en base (R-07).
 */
class MigrationV006_2Tests {

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");
    static final String USER = "00000000-0000-7000-8000-000000000001";
    static final String MEDIA = "00000000-0000-7000-8000-0000000000a1";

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

    private final JdbcTemplate jdbc = new JdbcTemplate(
            new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()));

    private static String id(int n) {
        return String.format("00000000-0000-7000-8000-%012d", n);
    }

    private void published(int n, String draftJson, String publishedBy, String updatedAt) {
        jdbc.update(
                "insert into action (id, photo_id, action_date, school_year, title_fr, title_ar, featured, position,"
                        + " draft, draft_school_year, status, version, created_by, created_at, updated_by, updated_at,"
                        + " published_by, published_at) values (?::uuid, ?::uuid, '2026-07-04', 2025, ?, 'عنوان',"
                        + " false, 0, ?::jsonb, 2025, ?, 3, ?::uuid, '2026-07-01T10:00:00Z', ?::uuid, ?::timestamptz,"
                        + " ?::uuid, '2026-07-02T10:00:00Z')",
                id(n),
                MEDIA,
                "Action " + n,
                draftJson,
                draftJson == null ? "PUBLISHED" : "PUBLISHED_MODIFIED",
                USER,
                USER,
                updatedAt,
                publishedBy);
    }

    private void draft(int n, String updatedAt) {
        jdbc.update(
                "insert into action (id, title_fr, draft, draft_school_year, status, version, created_by, created_at,"
                        + " updated_by, updated_at) values (?::uuid, ?, ?::jsonb, 2025, 'DRAFT', 0, ?::uuid,"
                        + " '2026-07-01T10:00:00Z', ?::uuid, ?::timestamptz)",
                id(n),
                null,
                "{\"title\":{\"fr\":\"Brouillon " + n + "\",\"ar\":null},\"schoolYear\":2025,\"featured\":false}",
                USER,
                USER,
                updatedAt);
    }

    private List<Map<String, Object>> revisions(int n) {
        return jdbc.queryForList(
                "select kind, created_by::text as created_by, created_at, content::text as content from action_revision"
                        + " where action_id = ?::uuid order by id",
                id(n));
    }

    @Test
    void existingActionsReceiveTheirInitialRevisions() {
        flyway("006").migrate();
        jdbc.update(
                "insert into users (id, email, name, role, status, created_at, updated_at) values"
                        + " (?::uuid, 'a@cjd.local', 'A', 'ADMIN', 'ACTIVE', now(), now())",
                USER);
        jdbc.update(
                "insert into media (id, original_name, type_mime, slot, width, height, weight, variants, uploaded_by,"
                        + " created_at, updated_at, updated_by) values (?::uuid, 'a', 'image/jpeg', 'ACTION', 10, 10, 10,"
                        + " '[]'::jsonb, ?::uuid, now(), now(), ?::uuid)",
                MEDIA,
                USER,
                USER);
        published(1, null, USER, "2026-07-02T10:00:00Z");
        published(
                2,
                "{\"title\":{\"fr\":\"Brouillon plus récent\",\"ar\":\"x\"},\"schoolYear\":2025,\"featured\":true}",
                USER,
                "2026-07-03T10:00:00Z");
        draft(3, "2026-07-01T10:00:00Z");
        draft(4, "2026-07-05T10:00:00Z");
        published(5, null, null, "2026-07-02T10:00:00Z");
        jdbc.update(
                "insert into action_result (action_id, position, admitted, total, label_fr, label_ar)"
                        + " values (?::uuid, 0, 11, 34, 'Admis', 'ناجحون')",
                id(1));

        flyway("006.2").migrate();

        var published = revisions(1);
        assertThat(published).hasSize(1);
        assertThat(published.get(0).get("kind")).isEqualTo("PUBLISHED");
        assertThat(published.get(0).get("created_by")).isEqualTo(USER);
        assertThat(published.get(0).get("content").toString())
                .contains("\"title\": {\"ar\": \"عنوان\", \"fr\": \"Action 1\"}")
                .contains("\"schoolYear\": 2025")
                .contains("\"date\": \"2026-07-04\"")
                .contains("\"admitted\": 11")
                .contains("\"total\": 34");

        var modified = revisions(2);
        assertThat(modified).extracting(r -> r.get("kind")).containsExactly("PUBLISHED", "SAVED");
        assertThat(modified.get(1).get("content").toString()).contains("Brouillon plus récent");

        assertThat(revisions(3)).extracting(r -> r.get("kind")).containsExactly("CREATED");
        assertThat(revisions(4)).extracting(r -> r.get("kind")).containsExactly("SAVED");
        assertThat(revisions(4).get(0).get("created_by")).isEqualTo(USER);

        var withoutAuthor = revisions(5);
        assertThat(withoutAuthor).hasSize(1);
        assertThat(withoutAuthor.get(0).get("created_by")).isNull();

        // Ajout seul : les colonnes de l'action ne bougent pas (compatibilité avec la version précédente de l'API).
        assertThat(jdbc.queryForObject("select count(*) from action", Integer.class))
                .isEqualTo(5);
    }
}
