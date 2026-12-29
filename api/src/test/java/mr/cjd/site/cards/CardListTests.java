package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 021, FR-013 et FR-009 : liste filtrée par exercice et statut ; aucune adresse IP conservée. */
class CardListTests extends CardsIntegrationTest {

    @Test
    void listIsFilteredByStatusAndYear() {
        var admin = openSession("ADMIN").browser();
        var active = generated(admin, eligibleMember(admin, "Liste Active"));
        var revoked = generated(admin, eligibleMember(admin, "Liste Révoquée"));
        expected(
                admin.post(CARDS + "/" + revoked.get("id").asString() + "/revoke", "{\"reason\":\"ERROR\"}"),
                HttpStatus.OK);

        var valid = json(expected(admin.get(CARDS + "?status=ACTIVE"), HttpStatus.OK));
        assertThat(valid.get("fiscalYear").asInt()).isEqualTo(currentYear());
        assertThat(valid.get("cards").findValuesAsString("id"))
                .contains(active.get("id").asString())
                .doesNotContain(revoked.get("id").asString());
        var revokedList = json(expected(admin.get(CARDS + "?status=REVOKED"), HttpStatus.OK));
        assertThat(revokedList.get("cards").findValuesAsString("id"))
                .contains(revoked.get("id").asString())
                .doesNotContain(active.get("id").asString());
        assertThat(json(admin.get(CARDS + "?fiscalYear=" + (currentYear() - 5)))
                        .get("cards")
                        .size())
                .isZero();
        assertThat(admin.get(CARDS + "?status=INVENTED").status()).isEqualTo(400);
    }

    @Test
    void exportFollowsTheScreenAndIsJournaled() {
        var admin = openSession("ADMIN").browser();
        var card = generated(admin, eligibleMember(admin, "Export Carte"));
        eligibleMember(admin, "Export Autre");

        var csv = expected(
                        admin.post(
                                CARDS + "/export.csv",
                                "{\"ids\":[\"" + card.get("memberId").asString() + "\"]}"),
                        HttpStatus.OK)
                .body();
        assertThat(csv)
                .contains("Membre;N°;Catégorie;Cotisation;Carte")
                .containsPattern("Export Carte;CJD-\\d{4};")
                .doesNotContain("Export Autre");
        assertThat(expected(admin.post(CARDS + "/export.csv", "{}"), HttpStatus.OK)
                        .body())
                .contains("Export Autre");
        assertThat(auditActions()).contains("card.export");
    }

    @Test
    void noIpAddressIsStored() {
        var columns = jdbc.queryForList(
                "select column_name from information_schema.columns where table_name = 'membership_card'",
                String.class);
        assertThat(columns).noneMatch(c -> c.contains("ip") || c.contains("address"));
    }
}
