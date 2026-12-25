package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1 : membres du bureau — ajout, ordre, archivage, conflits (FR-001 à FR-003, FR-006, FR-007, FR-009). */
class BoardMemberTests extends TeamIntegrationTest {

    @Test
    void addedMemberAppearsOnSiteInBothLanguagesLast() {
        var editor = openSession("EDITOR").browser();
        addMember(editor, "Cissé Yamodou", "Président", "الرئيس");
        addMember(editor, "Salou Camara", "Secrétaire général", "الأمين العام");

        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("Cissé Yamodou", "Salou Camara");
        var ar = json(browser().get("/api/public/team?lang=ar"));
        assertThat(ar.get(0).get("role").asText()).isEqualTo("الرئيس");
        assertThat(ar.get(0).get("name").asText()).isEqualTo("Cissé Yamodou");
    }

    @Test
    void missingNameOrFrenchRoleIsRefusedPerField() {
        var editor = openSession("EDITOR").browser();

        var response = editor.post("/api/admin/board-members", body(member("", "", "الرئيس")));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        var fields = json(response).get("errors").toString();
        assertThat(fields).contains("\"name\"").contains("role.fr");
        assertThat(json(editor.get("/api/admin/board-members")).size()).isZero();
    }

    @Test
    void emptyArabicRoleIsNotReplacedByFrenchOnSite() {
        var editor = openSession("EDITOR").browser();
        addMember(editor, "Salou Camara", "Secrétaire général", null);

        var ar = json(browser().get("/api/public/team?lang=ar"));

        assertThat(ar.get(0).get("role").isNull()).isTrue();
    }

    @Test
    void textsAreLimitedAndForbiddenCharactersRefused() {
        var editor = openSession("EDITOR").browser();

        var tooLong = editor.post("/api/admin/board-members", body(member("x".repeat(81), "Président", null)));
        var bidi = editor.post("/api/admin/board-members", body(member("Cissé", "Pré‮sident", null)));

        expected(tooLong, HttpStatus.UNPROCESSABLE_CONTENT);
        expected(bidi, HttpStatus.UNPROCESSABLE_CONTENT);
    }

    @Test
    void reorderingAppliesToSiteAndStaleListIsRefused() {
        var editor = openSession("EDITOR").browser();
        var a = addMember(editor, "A", "R", null);
        var b = addMember(editor, "B", "R", null);
        var c = addMember(editor, "C", "R", null);

        expected(editor.put("/api/admin/board-members/order", ids(c, a, b)), HttpStatus.NO_CONTENT);
        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("C", "A", "B");

        expected(editor.put("/api/admin/board-members/order", ids(a)), HttpStatus.CONFLICT);
        assertThat(auditLogLabels("board-member.reordered")).containsExactly("Bureau : ordre modifié");
    }

    @Test
    void formerMemberLeavesSiteAndComesBackLast() {
        var editor = openSession("EDITOR").browser();
        var a = addMember(editor, "A", "R", null);
        addMember(editor, "B", "R", null);
        var path = "/api/admin/board-members/" + a;

        var former = editor.put(path + "/status", body(Map.of("status", "FORMER", "version", version(editor, path))));
        expected(former, HttpStatus.OK);

        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("B");
        assertThat(json(editor.get("/api/admin/board-members?status=FORMER")).size())
                .isEqualTo(1);

        expected(
                editor.put(path + "/status", body(Map.of("status", "ACTIVE", "version", version(editor, path)))),
                HttpStatus.OK);
        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("B", "A");
        assertThat(journal("board-member.created")).containsExactly("A · R", "B · R");
        assertThat(journal("board-member.status")).containsExactly("A | : actif → ancien", "A | : ancien → actif");
    }

    @Test
    void concurrentEditIsRefusedWithAuthorAndTime() {
        var first = openSession("EDITOR").browser();
        var second = openSession("ADMIN").browser();
        var id = addMember(first, "A", "R", null);
        var path = "/api/admin/board-members/" + id;
        int stale = version(first, path);
        var change = member("A2", "R", null);
        change.put("version", stale);
        expected(second.put(path, body(change)), HttpStatus.OK);

        var late = first.put(path, body(change));

        expected(late, HttpStatus.CONFLICT);
        assertThat(json(late).get("updatedAt").asText()).isNotBlank();
        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("A2");
    }

    @Test
    void portraitMustBeAPortraitMedia() {
        var editor = openSession("EDITOR").browser();
        var fields = member("A", "R", null);
        fields.put("portraitId", logo(editor).toString());

        expected(editor.post("/api/admin/board-members", body(fields)), HttpStatus.UNPROCESSABLE_CONTENT);

        fields.put("portraitId", portrait(editor).toString());
        expected(editor.post("/api/admin/board-members", body(fields)), HttpStatus.CREATED);
        assertThat(json(browser().get("/api/public/team?lang=fr"))
                        .get(0)
                        .get("portrait")
                        .get("src")
                        .asText())
                .isNotBlank();
    }

    /** SPEC 007.1, US1.2 : statut et champs en un seul enregistrement ; absent, le statut ne change pas. */
    @Test
    void statusIsSavedWithTheForm() {
        var editor = openSession("EDITOR").browser();
        var id = addMember(editor, "A", "R", null);
        var path = "/api/admin/board-members/" + id;
        var change = member("A2", "R2", null);
        change.put("version", version(editor, path));
        change.put("status", "FORMER");

        var saved = editor.put(path, body(change));

        expected(saved, HttpStatus.OK);
        assertThat(json(saved).get("status").asText()).isEqualTo("FORMER");
        assertThat(json(saved).get("name").asText()).isEqualTo("A2");
        assertThat(publicNames("/api/public/team?lang=fr")).isEmpty();
        assertThat(auditLogLabels("board-member.status")).containsExactly("Membre « A2 » : passé en ancien");

        change.remove("status");
        change.put("version", version(editor, path));
        assertThat(json(editor.put(path, body(change))).get("status").asText()).isEqualTo("FORMER");
        assertThat(auditLogLabels("board-member.status")).hasSize(1);
    }

    private static String ids(UUID... ids) {
        return body(Map.of("ids", List.of(ids).stream().map(UUID::toString).toList()));
    }
}
