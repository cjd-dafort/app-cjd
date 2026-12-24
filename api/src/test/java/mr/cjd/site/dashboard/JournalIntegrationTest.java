package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.auth.TestHttpClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Raccourcis des tests du journal (SPEC 011.1) : lignes écrites en base, lecture par l'API. */
abstract class JournalIntegrationTest extends AuthIntegrationTest {

    static final JsonMapper JSON = JsonMapper.builder().build();
    static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");
    static final String BASE = "/api/admin/audit-log";

    static Instant at(int year, int month, int day, int hour, int minute) {
        return ZonedDateTime.of(year, month, day, hour, minute, 0, 0, ZONE).toInstant();
    }

    /** @param changes tableau JSON, ou {@code null} */
    void insert(UUID user, String action, String detail, String changes, Instant at) {
        jdbc.update(
                "insert into audit_log (user_id, action, content_type, content_id, label, detail, changes, created_at)"
                        + " values (?, ?, 'X', '1', 'Phrase du fil', ?, cast(? as jsonb), ?)",
                user,
                action,
                detail,
                changes,
                Timestamp.from(at));
    }

    void insert(UUID user, String action, String detail) {
        insert(user, action, detail, null, Instant.now());
    }

    UUID person(String name, String status) {
        var id = createUser(address(), "EDITOR", status);
        jdbc.update("update users set name = ? where id = ?", name, id);
        return id;
    }

    /** Administrateur connecté, journal vidé de sa connexion. */
    TestHttpClient admin() {
        var admin = openSession("ADMIN").browser();
        jdbc.update("delete from audit_log");
        return admin;
    }

    static JsonNode read(TestHttpClient browser, String query) {
        var reply = browser.get(BASE + query);
        assertThat(reply.status()).as(reply.body()).isEqualTo(200);
        return JSON.readTree(reply.body());
    }

    static List<String> details(JsonNode page) {
        var details = new ArrayList<String>();
        page.get("items").forEach(i -> details.add(i.get("detail").asString()));
        return details;
    }

    static List<String> search(TestHttpClient browser, String text) {
        return details(read(browser, "?q=" + URLEncoder.encode(text, StandardCharsets.UTF_8)));
    }
}
