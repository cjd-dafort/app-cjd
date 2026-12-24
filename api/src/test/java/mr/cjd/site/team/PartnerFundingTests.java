package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doReturn;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.team.api.TeamApi;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import tools.jackson.databind.JsonNode;

/** SPEC 007.2 : partenaire bailleur d'une subvention — note, suppression et masquage (FR-004, FR-005). */
class PartnerFundingTests extends TeamIntegrationTest {

    private static final String TITLE = "Cours d'essai";

    @MockitoSpyBean
    private TeamApi team;

    private JsonNode grant(TestHttpClient admin, UUID partnerId) {
        var response = admin.post("/api/admin/grants", body(grantFields(partnerId, null)));
        expected(response, HttpStatus.CREATED);
        return json(response);
    }

    private static LinkedHashMap<String, Object> grantFields(UUID partnerId, Integer version) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("funder", "Bailleur d'essai");
        fields.put("title", TITLE);
        fields.put("grantedAmount", 1000);
        fields.put("startDate", "2026-01-01");
        fields.put("endDate", "2026-12-31");
        fields.put("partnerId", partnerId);
        fields.put("version", version);
        return fields;
    }

    private void hide(TestHttpClient admin, UUID partnerId) {
        var current = json(admin.get("/api/admin/partners/" + partnerId));
        var fields = new LinkedHashMap<String, Object>();
        fields.put("version", current.get("version").asInt());
        fields.put("name", current.get("name").asString());
        fields.put("logoId", current.get("logoId").asString());
        fields.put("visible", false);
        expected(admin.put("/api/admin/partners/" + partnerId, body(fields)), HttpStatus.OK);
    }

    @Test
    @DisplayName("US1.3 : la note donne l'intitulé à l'administrateur, pas à l'éditeur")
    void fundingTitlesAreReservedToAdmins() {
        var admin = openSession("ADMIN").browser();
        var funder = addPartner(admin, "Bailleur", null);
        var other = addPartner(admin, "Autre", null);
        grant(admin, funder);
        var editor = openSession("EDITOR").browser();

        var seenByAdmin = json(admin.get("/api/admin/partners/" + funder)).get("funding");
        var seenByEditor = json(editor.get("/api/admin/partners/" + funder)).get("funding");

        assertThat(seenByAdmin.get("funded").asBoolean()).isTrue();
        assertThat(seenByAdmin.get("grantTitles").get(0).asString()).isEqualTo(TITLE);
        assertThat(seenByEditor.get("funded").asBoolean()).isTrue();
        assertThat(seenByEditor.get("grantTitles").size()).isZero();
        assertThat(json(admin.get("/api/admin/partners/" + other))
                        .get("funding")
                        .get("funded")
                        .asBoolean())
                .isFalse();
        assertThat(editor.get("/api/admin/partners").body()).doesNotContain(TITLE);
    }

    @Test
    @DisplayName("US1.3 / FR-005 : après suppression, la subvention garde le nom du bailleur")
    void deletingPartnerKeepsFunderName() {
        var admin = openSession("ADMIN").browser();
        var funder = addPartner(admin, "Bailleur", null);
        var id = grant(admin, funder).get("id").asString();

        expected(admin.call("DELETE", "/api/admin/partners/" + funder, ""), HttpStatus.NO_CONTENT);

        var after = json(admin.get("/api/admin/grants/" + id));
        assertThat(after.get("funder").asString()).isEqualTo("Bailleur d'essai");
        assertThat(after.get("partnerId").isNull()).isTrue();
        assertThat(after.get("version").asInt()).isZero();
    }

    @Test
    @DisplayName("FR-005 : la subvention d'un partenaire masqué reste modifiable, sans pouvoir en choisir un masqué")
    void grantOfHiddenPartnerStaysEditable() {
        var admin = openSession("ADMIN").browser();
        var funder = addPartner(admin, "Bailleur", null);
        var hidden = addPartner(admin, "Masqué", null);
        var created = grant(admin, funder);
        var path = "/api/admin/grants/" + created.get("id").asString();
        hide(admin, funder);
        hide(admin, hidden);

        var kept = admin.put(path, body(grantFields(funder, 0)));
        expected(kept, HttpStatus.OK);
        var refused = admin.put(
                path, body(grantFields(hidden, json(kept).get("version").asInt())));

        assertThat(refused.status()).isGreaterThanOrEqualTo(400);
        assertThat(refused.body()).contains("partnerId");
    }

    @Test
    @DisplayName("FR-005 : supprimé entre la vérification et l'écriture, le partenaire est refusé sur le champ")
    void partnerDeletedDuringTheWriteIsRefusedOnTheField() {
        var admin = openSession("ADMIN").browser();
        var gone = UUID.randomUUID();
        // L'ancienne liste des partenaires visibles, lue juste avant la suppression.
        doReturn(List.of(new TeamApi.PartnerView(gone, "Bailleur", null, null)))
                .when(team)
                .visiblePartners();

        var refused = admin.post("/api/admin/grants", body(grantFields(gone, null)));

        expected(refused, HttpStatus.BAD_REQUEST);
        assertThat(refused.body()).contains("partnerId");
        assertThat(jdbc.queryForObject("select count(*) from grant_funding", Integer.class))
                .isZero();
    }

    @Test
    @DisplayName("FR-005 : la base vide le rattachement, même sans passer par l'application")
    void databaseDetachesTheDeletedPartner() {
        var admin = openSession("ADMIN").browser();
        var funder = addPartner(admin, "Bailleur", null);
        grant(admin, funder);

        jdbc.update("delete from partner where id = ?", funder);

        assertThat(jdbc.queryForObject("select count(*) from grant_funding where partner_id is null", Integer.class))
                .isEqualTo(1);
    }
}
