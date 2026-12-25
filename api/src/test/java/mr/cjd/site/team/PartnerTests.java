package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US2 : partenaires — logo, lien facultatif, masquage, ordre (FR-004, FR-006, FR-008). */
class PartnerTests extends TeamIntegrationTest {

    @Test
    void partnerWithoutLinkHasNoLinkOnSite() {
        var editor = openSession("EDITOR").browser();
        addPartner(editor, "AJDD", null);
        addPartner(editor, "UDDS", "https://udds.example.org/fr");

        var partners = json(browser().get("/api/public/partners"));

        assertThat(partners.get(0).get("link").isNull()).isTrue();
        assertThat(partners.get(1).get("link").asText()).isEqualTo("https://udds.example.org/fr");
        assertThat(partners.get(0).get("logo").get("src").asText()).isNotBlank();
    }

    @Test
    void invalidLinksAreRefused() {
        var editor = openSession("EDITOR").browser();
        for (var link : List.of(
                "javascript:alert(1)", "ftp://x.org", "https://", "https://u:p@x.org", "x.org", "http://a b.org")) {
            var fields = new LinkedHashMap<String, Object>();
            fields.put("name", "P");
            fields.put("logoId", logo(editor).toString());
            fields.put("link", link);
            var response = editor.post("/api/admin/partners", body(fields));
            assertThat(response.status()).as(link).isEqualTo(422);
            assertThat(response.body()).contains("link");
        }
        assertThat(json(editor.get("/api/admin/partners")).size()).isZero();
    }

    @Test
    void nameAndLogoAreRequired() {
        var editor = openSession("EDITOR").browser();

        var response = editor.post("/api/admin/partners", body(Map.of("name", " ")));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body()).contains("name").contains("logoId");
    }

    @Test
    void hiddenPartnerLeavesSiteButStaysInList() {
        var editor = openSession("EDITOR").browser();
        var id = addPartner(editor, "AJDD", null);
        addPartner(editor, "UDDS", null);
        var path = "/api/admin/partners/" + id;
        var edit = new LinkedHashMap<String, Object>();
        edit.put("version", version(editor, "/api/admin/partners/" + id));
        edit.put("name", "AJDD");
        edit.put(
                "logoId",
                json(editor.get("/api/admin/partners")).get(0).get("logoId").asText());
        edit.put("visible", false);

        expected(editor.put(path, body(edit)), HttpStatus.OK);

        assertThat(publicNames("/api/public/partners")).containsExactly("UDDS");
        assertThat(json(editor.get("/api/admin/partners")).size()).isEqualTo(2);
        assertThat(journal("partner.edited")).containsExactly("AJDD | visible sur le site : oui → non");
    }

    @Test
    void reorderingAppliesToSite() {
        var editor = openSession("EDITOR").browser();
        var a = addPartner(editor, "A", null);
        var b = addPartner(editor, "B", null);

        expected(
                editor.put("/api/admin/partners/order", body(Map.of("ids", List.of(b.toString(), a.toString())))),
                HttpStatus.NO_CONTENT);

        assertThat(publicNames("/api/public/partners")).containsExactly("B", "A");
    }

    @Test
    void usedLogoCannotBeDeletedFromMedia() {
        var editor = openSession("EDITOR").browser();
        addPartner(editor, "A", null);
        var logoId =
                json(editor.get("/api/admin/partners")).get(0).get("logoId").asText();

        var admin = openSession("ADMIN").browser();
        assertThat(admin.call("DELETE", "/api/admin/media/" + logoId, "").status())
                .isEqualTo(409);
    }
}
