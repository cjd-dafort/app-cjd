package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import mr.cjd.site.dashboard.domain.ActivityCatalog;
import mr.cjd.site.dashboard.domain.ActivityDomain;
import mr.cjd.site.members.MembersIntegrationTest;
import mr.cjd.site.messages.domain.MessageService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/**
 * SPEC 011.1, FR-005, FR-006 et SC-003 : chaque type d'activité qui touche à des données personnelles est déclenché avec
 * des valeurs repères ; aucune ne doit se retrouver au journal ni dans son export.
 */
class ActivityPrivacyTests extends MembersIntegrationTest {

    private static final String NAME = "Zeinebou Repère";
    private static final String PHONE = "46997711";
    private static final String EMAIL = "repere@exemple.test";
    private static final String[] FORBIDDEN = {
        "Zeinebou",
        "Repère",
        "46997711",
        "repere@",
        "@exemple.test",
        "Note secrète",
        "Motif secret",
        "Contenu secret",
        "Bénéficiaire secret",
        "nouveau-mot-de-passe",
        "41.223.96.7"
    };

    @Autowired
    private MessageService messages;

    @Test
    @DisplayName("Aucune donnée personnelle dans le libellé, le détail, les changements, la recherche ni l'export")
    void personalDataNeverReachesTheJournal() {
        var session = openSession("ADMIN");
        var admin = session.browser();
        accounts(admin);
        members(admin);
        mailbox(admin);
        expected(admin.put("/api/admin/settings", "{\"values\":{\"email_public\":\"" + EMAIL + "\"}}"), HttpStatus.OK);

        var missing = new HashSet<String>();
        for (var domain : List.of(
                ActivityDomain.MEMBERS,
                ActivityDomain.CARDS,
                ActivityDomain.MESSAGES,
                ActivityDomain.USERS,
                ActivityDomain.LOGIN,
                ActivityDomain.SETTINGS)) {
            missing.addAll(ActivityCatalog.codes(domain));
        }
        missing.removeAll(jdbc.queryForList("select distinct action from audit_log", String.class));
        // Reprise des classeurs : une commande, pas une route ; son journal est contrôlé par ImportOutputTests.
        missing.remove("club.data.imported");
        assertThat(missing).as("types d'activité non déclenchés par ce test").isEmpty();

        assertThat(jdbc.queryForList("select audit_log::text from audit_log", String.class))
                .allSatisfy(row -> assertThat(row).doesNotContainIgnoringCase(FORBIDDEN));
        var export =
                new String(admin.getBytes("/api/admin/audit-log/export.csv").bytes(), StandardCharsets.UTF_8);
        assertThat(export).contains("CJD-").doesNotContainIgnoringCase(FORBIDDEN);
        assertThat(jdbc.queryForObject("select count(*) from audit_log where detail is null", Integer.class))
                .as("chaque activité porte un détail")
                .isZero();
    }

    private void accounts(mr.cjd.site.auth.TestHttpClient admin) {
        var email = "repere-" + UUID.randomUUID() + "@exemple.test";
        admin.post("/api/admin/users", invitation("Oumar Sow", email, "EDITOR"));
        var id = jdbc.queryForObject("select id from users where email = ?", UUID.class, email);
        admin.post("/api/admin/users/" + id + "/invitation", "{}");
        admin.patch("/api/admin/users/" + id, "{\"role\":\"TREASURER\"}");
        admin.patch("/api/admin/users/" + id, "{\"status\":\"DISABLED\"}");
        admin.patch("/api/admin/users/" + id, "{\"status\":\"ACTIVE\"}");
        admin.call("DELETE", "/api/admin/users/" + id + "/sessions", "");
        admin.post("/api/admin/users/export.xlsx", "{}");
        admin.post("/api/admin/roles/export.pdf", "{}");
        var other = openSession("EDITOR");
        other.browser().fromIp("41.223.96.7");
        other.browser().put("/api/auth/me/password", "{\"password\":\"nouveau-mot-de-passe-2026\"}");
        other.browser().patch("/api/auth/me", "{\"name\":\"Aminata D.\"}");
        other.browser().call("DELETE", "/api/auth/me/sessions?others=true", "");
    }

    private void members(mr.cjd.site.auth.TestHttpClient admin) {
        int year = currentYear();
        currentScale(admin, 500);
        var correction = new HashMap<String, Object>();
        correction.put("category", "BOARD");
        correction.put("amount", 400);
        correction.put("reason", "Un zéro de trop");
        correction.put("version", scaleVersion(admin, year));
        expected(admin.post(DUES + "/scales/" + year + "/correction", body(correction)), HttpStatus.OK);

        var fields = memberFields(NAME, PHONE);
        fields.put("email", EMAIL);
        fields.put("notes", "Note secrète");
        var id = id(json(expected(admin.post(MEMBERS, body(fields)), HttpStatus.CREATED)));
        var path = MEMBERS + "/" + id;
        var exception = DUES + "/" + id + "/" + pastYear() + "/exception";
        scale(admin, pastYear(), 500);
        expected(admin.put(exception, body(Map.of("amount", 200, "reason", "Motif secret"))), HttpStatus.NO_CONTENT);
        expected(admin.call("DELETE", exception, ""), HttpStatus.NO_CONTENT);
        expected(
                admin.post(DUES + "/" + id + "/" + pastYear() + "/reminders", body(Map.of("language", "FR"))),
                HttpStatus.CREATED);
        var account = account(admin, "Caisse", "CASH", 50_000);
        var paid = json(expected(
                pay(admin, id, pastYear(), with(payment(account, 500, 500, List.of(0)), "note", "Note secrète")),
                HttpStatus.CREATED));
        expected(
                admin.post(
                        DUES + "/payments/" + paid.get("id").asString() + "/cancel", body(Map.of("reason", "Erreur"))),
                HttpStatus.NO_CONTENT);
        expected(admin.get(DUES + "/export.csv"), HttpStatus.OK);
        expected(admin.get("/api/admin/reports/dues/export.csv?year=" + pastYear()), HttpStatus.OK);
        expected(admin.get("/api/admin/cashbook/transactions/export.csv"), HttpStatus.OK);
        record(admin, with(expense(account, 700, "Cahiers", receipt(admin)), "payee", "Bénéficiaire secret"));

        expected(editMember(admin, id, Map.of("category", "BOARD")), HttpStatus.OK);
        expected(editMember(admin, id, Map.of("preferredLanguage", "AR")), HttpStatus.OK);
        expected(editMember(admin, id, Map.of("name", NAME + " bis", "phone", "46997712")), HttpStatus.OK);
        expected(editMember(admin, id, exemption("Motif secret")), HttpStatus.OK);
        expected(editMember(admin, id, exemption("Motif secret bis")), HttpStatus.OK);
        var removal = new HashMap<String, Object>();
        removal.put("exemption", null);
        removal.put("exemptionMistake", true);
        expected(editMember(admin, id, removal), HttpStatus.OK);
        expected(editMember(admin, id, exemption("Motif secret")), HttpStatus.OK);
        var picture = path + "/photo";
        expected(
                admin.putFile(picture + "?x=0&y=0&w=240&h=300", "file", "p.jpg", "image/jpeg", photo()), HttpStatus.OK);
        var removed = json(expected(admin.call("DELETE", picture, ""), HttpStatus.OK));
        expected(
                admin.post(
                        picture + "/undo",
                        body(Map.of("revision", removed.get("revision").asInt()))),
                HttpStatus.OK);
        expected(admin.get(path + "/export"), HttpStatus.OK);
        assertThat(admin.getBytes(MEMBERS + "/export.xlsx?status=ACTIVE&category=BOARD")
                        .status())
                .isEqualTo(200);
        assertThat(journal("member.registry.exported")).containsExactly("1 membre · Actif · Bureau");

        var undone = json(expected(admin.post(path + "/cards", "{}"), HttpStatus.CREATED));
        var cards = "/api/admin/cards/";
        expected(admin.call("DELETE", cards + undone.get("id").asString(), ""), HttpStatus.NO_CONTENT);
        var card = json(expected(admin.post(path + "/cards", "{}"), HttpStatus.CREATED));
        expected(
                admin.post(
                        cards + "sheet.pdf", "{\"cardIds\":[\"" + card.get("id").asString() + "\"]}"),
                HttpStatus.OK);
        expected(admin.post(cards + "export.csv", "{}"), HttpStatus.OK);
        var second =
                json(expected(admin.post(cards + card.get("id").asString() + "/reissue", "{}"), HttpStatus.CREATED));
        expected(
                admin.post(
                        cards + second.get("id").asString() + "/revoke",
                        "{\"reason\":\"LOST\",\"note\":\"Motif secret\"}"),
                HttpStatus.OK);
        removal.remove("exemptionMistake");
        expected(editMember(admin, id, removal), HttpStatus.OK);
        expected(editMember(admin, id, Map.of("status", "FORMER")), HttpStatus.OK);
        expected(editMember(admin, id, Map.of("status", "ACTIVE")), HttpStatus.OK);
        expected(admin.post(path + "/anonymize", "{}"), HttpStatus.OK);
        expected(admin.call("DELETE", MEMBERS + "/" + member(admin, NAME), ""), HttpStatus.NO_CONTENT);
    }

    private static Map<String, Object> exemption(String reason) {
        return Map.of("exemption", Map.of("reason", reason));
    }

    private void mailbox(mr.cjd.site.auth.TestHttpClient admin) {
        var ids = Stream.of("READ", "READ", "HANDLED").map(this::message).toList();
        var path = "/api/admin/messages/" + ids.getFirst();
        expected(admin.patch(path, "{\"handled\":true}"), HttpStatus.OK);
        expected(admin.patch(path, "{\"handled\":false}"), HttpStatus.OK);
        expected(admin.patch(path, "{\"note\":\"Note secrète\"}"), HttpStatus.OK);
        expected(admin.get("/api/admin/messages/export.csv?q=Zeinebou"), HttpStatus.OK);
        expected(admin.call("DELETE", "/api/admin/messages/" + ids.get(1), ""), HttpStatus.NO_CONTENT);
        expected(admin.post("/api/admin/messages/restorations", "{\"ids\":[\"" + ids.get(1) + "\"]}"), HttpStatus.OK);
        messages.purge();
    }

    private UUID message(String status) {
        var id = UUID.randomUUID();
        var received = Timestamp.from(Instant.now().minus(java.time.Duration.ofDays(2000)));
        jdbc.update(
                "insert into message (id, name, contact, contact_type, profile, text, language, status, received_at,"
                        + " handled_at, copy_status, copy_attempts, search_text)"
                        + " values (?, ?, ?, 'EMAIL', 'DONOR', 'Contenu secret', 'FR', ?, ?, ?, 'SENT', 1, 'x')",
                id,
                NAME,
                EMAIL,
                status,
                received,
                "HANDLED".equals(status) ? received : null);
        return id;
    }

    private static byte[] photo() {
        try {
            var image = new java.awt.image.BufferedImage(300, 400, java.awt.image.BufferedImage.TYPE_INT_RGB);
            var out = new java.io.ByteArrayOutputStream();
            javax.imageio.ImageIO.write(image, "jpg", out);
            return out.toByteArray();
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }
}
