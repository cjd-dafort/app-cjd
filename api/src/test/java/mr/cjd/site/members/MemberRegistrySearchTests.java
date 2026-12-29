package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.zip.ZipFile;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 014.1, US1 : liste, numéro CJD, recherche, filtres et export du registre. */
class MemberRegistrySearchTests extends MembersIntegrationTest {

    @Test
    void listShowsNumberCategoryAndDueStatus() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var id = member(admin, "Aminata", "STUDENT");
        numbered(id, 14);
        var row = json(expected(admin.get(MEMBERS + "?status=ACTIVE"), HttpStatus.OK))
                .get(0);
        assertThat(row.get("memberNumber").asString()).isEqualTo("CJD-0014");
        assertThat(row.get("category").asString()).isEqualTo("STUDENT");
        assertThat(row.get("dueStatus").isNull()).isFalse();
        assertThat(memberDetail(admin, id).get("memberNumber").asString()).isEqualTo("CJD-0014");
        var other = member(admin, "Sans carte");
        assertThat(memberDetail(admin, other).get("memberNumber").isNull()).isTrue();
    }

    @Test
    void searchByNamePhoneOrNumberAndFilters() {
        var treasurer = openSession("TREASURER").browser();
        var fields = memberFields("Fatimétou Sy", "36 11 22 33");
        fields.put("category", "BOARD");
        var id = id(json(expected(treasurer.post(MEMBERS, body(fields)), HttpStatus.CREATED)));
        numbered(id, 7);
        member(treasurer, "Moussa", "STUDENT");

        for (var query : new String[] {"fatimetou", "36 11 22", "CJD-0007", "cjd 7", "0007"}) {
            var found = json(expected(treasurer.get(MEMBERS + "?q=" + query.replace(" ", "%20")), HttpStatus.OK));
            assertThat(found.findValuesAsString("id")).as(query).containsExactly(id.toString());
        }
        assertThat(ids(treasurer.get(MEMBERS + "?q=cjd-9999"))).isEmpty();
        assertThat(ids(treasurer.get(MEMBERS + "?category=BOARD")).findValuesAsString("id"))
                .containsExactly(id.toString());
        assertThat(ids(treasurer.get(MEMBERS + "?status=FORMER"))).isEmpty();
    }

    @Test
    void administratorExportsTheRegistryAndItIsLogged() {
        var admin = openSession("ADMIN").browser();
        var fields = memberFields("=HYPERLINK(\"x\")", "22 44 66 88");
        fields.put("notes", "note interne");
        var id = id(json(expected(admin.post(MEMBERS, body(fields)), HttpStatus.CREATED)));
        numbered(id, 3);

        var reply = admin.getBytes(MEMBERS + "/export.xlsx?status=ACTIVE");
        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.header("Content-Disposition")).contains("registre-membres.xlsx");
        var parts = unzip(reply.bytes());
        var content = String.join("", parts.values());
        assertThat(content).contains("CJD-0003", "22446688", "HYPERLINK").doesNotContain("note interne");
        assertThat(parts.get("xl/worksheets/sheet1.xml")).doesNotContain("<f>");
        assertThat(auditActions()).contains("member.registry.exported");
        assertThat(String.join(" ", jdbc.queryForList("select label from audit_log", String.class)))
                .contains("(statut : ACTIVE, catégorie : ALL)")
                .doesNotContain("22446688")
                .doesNotContain("HYPERLINK");
    }

    @Test
    void registryExportHoldsOnlyTheRowsOnScreen() {
        var admin = openSession("ADMIN").browser();
        var shown = memberFields("Ligne Affichée", nextPhone());
        var id = id(json(expected(admin.post(MEMBERS, body(shown)), HttpStatus.CREATED)));
        expected(admin.post(MEMBERS, body(memberFields("Ligne Masquée", nextPhone()))), HttpStatus.CREATED);

        var reply = admin.post(MEMBERS + "/export.xlsx", "{\"ids\":[\"" + id + "\"]}");

        assertThat(reply.status()).isEqualTo(200);
        assertThat(auditActions()).contains("member.registry.exported");
        assertThat(String.join(" ", jdbc.queryForList("select label from audit_log", String.class)))
                .contains("Export du registre des membres : 1 membre(s)");
    }

    @Test
    void treasurerCannotExportTheRegistry() {
        var treasurer = openSession("TREASURER").browser();
        expected(treasurer.get(MEMBERS + "/export.xlsx"), HttpStatus.FORBIDDEN);
        assertThat(auditActions()).doesNotContain("member.registry.exported");
    }

    private JsonNode ids(mr.cjd.site.auth.TestHttpClient.Reply reply) {
        return json(expected(reply, HttpStatus.OK));
    }

    private void numbered(UUID id, int number) {
        jdbc.update("update member set member_number = ? where id = ?", number, id);
    }

    /** Lecture par le répertoire central : la lecture en flux refuse les entrées écrites par fastexcel. */
    private static Map<String, String> unzip(byte[] bytes) {
        var parts = new LinkedHashMap<String, String>();
        try {
            var file = Files.createTempFile("registre", ".xlsx");
            try {
                Files.write(file, bytes);
                try (var zip = new ZipFile(file.toFile())) {
                    for (var entry : java.util.Collections.list(zip.entries())) {
                        parts.put(
                                entry.getName(),
                                new String(zip.getInputStream(entry).readAllBytes(), StandardCharsets.UTF_8));
                    }
                }
            } finally {
                Files.delete(file);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return parts;
    }
}
