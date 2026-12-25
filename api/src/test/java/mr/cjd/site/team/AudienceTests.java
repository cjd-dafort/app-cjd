package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US3 : les quatre publics « Devenir partenaire » (FR-005). */
class AudienceTests extends TeamIntegrationTest {

    private static String edit(int version, String titleFr, String titleAr, String textFr, String textAr) {
        return body(Map.of(
                "version", version,
                "title", Map.of("fr", titleFr, "ar", titleAr),
                "text", Map.of("fr", textFr, "ar", textAr)));
    }

    @Test
    void fourFixedAudiencesStartEmpty() {
        var admin = openSession("ADMIN").browser();

        var list = json(admin.get("/api/admin/audiences"));

        assertThat(list.size()).isEqualTo(4);
        assertThat(list.get(0).get("key").asText()).isEqualTo("PUBLIC");
        assertThat(list.get(0).get("title").get("fr").isNull()).isTrue();
    }

    @Test
    void adminEditsAndSiteFollowsWithoutLanguageFallback() {
        var admin = openSession("ADMIN").browser();

        expected(
                admin.put(
                        "/api/admin/audiences/COMPANY",
                        edit(0, "Entreprises privées", "", "Parrainez une session.", "")),
                HttpStatus.OK);

        assertThat(journal("audience.edited"))
                .containsExactly(
                        "Entreprises privées | titre (français) : (vide) → Entreprises privées ; texte (français) modifié");
        var fr = json(browser().get("/api/public/audiences?lang=fr"));
        var ar = json(browser().get("/api/public/audiences?lang=ar"));
        assertThat(fr.get(2).get("title").asText()).isEqualTo("Entreprises privées");
        assertThat(ar.get(2).get("title").isNull()).isTrue();
        assertThat(ar.get(2).get("text").isNull()).isTrue();
        assertThat(json(admin.get("/api/admin/audiences"))
                        .get(2)
                        .get("missingArabicFields")
                        .asInt())
                .isEqualTo(2);
    }

    @Test
    void editorCanReadButNotWrite() {
        var editor = openSession("EDITOR").browser();

        expected(editor.get("/api/admin/audiences"), HttpStatus.OK);
        expected(editor.put("/api/admin/audiences/NGO", edit(0, "a", "b", "c", "d")), HttpStatus.FORBIDDEN);
    }

    @Test
    void audiencesCannotBeCreatedOrDeleted() {
        var admin = openSession("ADMIN").browser();

        assertThat(admin.post("/api/admin/audiences", "{}").status()).isIn(404, 405);
        assertThat(admin.call("DELETE", "/api/admin/audiences/NGO", "").status())
                .isIn(403, 404, 405);
        assertThat(json(admin.get("/api/admin/audiences")).size()).isEqualTo(4);
        expected(admin.put("/api/admin/audiences/OTHER", edit(0, "a", "b", "c", "d")), HttpStatus.NOT_FOUND);
    }

    @Test
    void staleVersionAndTooLongTextsAreRefused() {
        var admin = openSession("ADMIN").browser();
        expected(admin.put("/api/admin/audiences/NGO", edit(0, "a", "b", "c", "d")), HttpStatus.OK);

        expected(admin.put("/api/admin/audiences/NGO", edit(0, "a", "b", "c", "d")), HttpStatus.CONFLICT);
        expected(
                admin.put("/api/admin/audiences/NGO", edit(1, "a", "b", "x".repeat(301), "d")),
                HttpStatus.UNPROCESSABLE_CONTENT);
    }
}
