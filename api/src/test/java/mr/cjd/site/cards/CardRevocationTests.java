package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 021, T046 à T048 : révocation (US4-1, US4-4), réémission (US4-2), membre devenu « Ancien » (US4-3). */
class CardRevocationTests extends CardsIntegrationTest {

    String revokeBody(String reason) {
        return "{\"reason\":\"" + reason + "\"}";
    }

    String code(tools.jackson.databind.JsonNode card) {
        return card.get("verificationCode").asString().replace("-", "");
    }

    @Test
    void adminRevokesWithReasonAndNextScanSaysRevoked() {
        var admin = openSession("ADMIN").browser();
        var card = generated(admin, eligibleMember(admin, "Révocation Motif"));
        var id = card.get("id").asString();
        var revoked = json(expected(admin.post(CARDS + "/" + id + "/revoke", revokeBody("LOST")), HttpStatus.OK));
        assertThat(revoked.get("status").asString()).isEqualTo("REVOKED");
        assertThat(revoked.get("revocationReason").asString()).isEqualTo("LOST");
        assertThat(json(browser().get(CardVerificationTests.PUBLIC + code(card)))
                        .get("status")
                        .asString())
                .isEqualTo("REVOKED");
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'card.revoked' and content_id = ?",
                        Integer.class,
                        id))
                .isEqualTo(1);
        // Une carte déjà révoquée ne l'est pas deux fois.
        assertThat(admin.post(CARDS + "/" + id + "/revoke", revokeBody("ERROR")).status())
                .isEqualTo(409);
    }

    @Test
    void noteAndAuthorAreShownToTheBoardButNeverPublicly() {
        var admin = openSession("ADMIN").browser();
        var member = eligibleMember(admin, "Révocation Précision");
        var card = generated(admin, member);
        var path = CARDS + "/" + card.get("id").asString() + "/revoke";
        assertThat(admin.post(path, "{\"reason\":\"LOST\",\"note\":\"" + "x".repeat(201) + "\"}")
                        .status())
                .isEqualTo(422);
        expected(admin.post(path, "{\"reason\":\"LOST\",\"note\":\"  Sac volé  \"}"), HttpStatus.OK);
        var seen = json(expected(admin.get(MEMBERS + "/" + member + "/card"), HttpStatus.OK))
                .get("history")
                .get(0);
        assertThat(seen.get("revocationNote").asString()).isEqualTo("Sac volé");
        assertThat(seen.get("revokedByName").asString()).isNotBlank();
        assertThat(seen.get("verificationCode").asString())
                .isEqualTo(card.get("verificationCode").asString());
        assertThat(browser().get(CardVerificationTests.PUBLIC + code(card)).body())
                .doesNotContain("Sac volé");
    }

    @Test
    void reasonIsRequiredAndTreasurerCannotRevoke() {
        var admin = openSession("ADMIN").browser();
        var id = generated(admin, eligibleMember(admin, "Révocation Refus"))
                .get("id")
                .asString();
        assertThat(admin.post(CARDS + "/" + id + "/revoke", "{}").status()).isEqualTo(422);
        assertThat(admin.post(CARDS + "/" + id + "/revoke", revokeBody("INVENTED"))
                        .status())
                .isEqualTo(422);
        var treasurer = openSession("TREASURER").browser();
        assertThat(treasurer
                        .post(CARDS + "/" + id + "/revoke", revokeBody("LOST"))
                        .status())
                .isEqualTo(403);
    }

    @Test
    void reissueReplacesTheOldCardAndIsLogged() {
        var admin = openSession("ADMIN").browser();
        var first = generated(admin, eligibleMember(admin, "Réémission Remplacée"));
        var treasurer = openSession("TREASURER").browser();
        var second = json(expected(
                treasurer.post(CARDS + "/" + first.get("id").asString() + "/reissue", "{}"), HttpStatus.CREATED));
        assertThat(second.get("status").asString()).isEqualTo("ACTIVE");
        assertThat(jdbc.queryForObject(
                        "select replaced_by::text from membership_card where id = ?::uuid",
                        String.class,
                        first.get("id").asString()))
                .isEqualTo(second.get("id").asString());
        assertThat(json(browser().get(CardVerificationTests.PUBLIC + code(first)))
                        .get("status")
                        .asString())
                .isEqualTo("REPLACED");
        assertThat(jdbc.queryForObject("select count(*) from audit_log where action = 'card.reissued'", Integer.class))
                .isPositive();
        // L'ancienne carte ne peut plus être réémise.
        assertThat(admin.post(CARDS + "/" + first.get("id").asString() + "/reissue", "{}")
                        .status())
                .isEqualTo(409);
    }

    @Test
    void formerMemberLosesTheCardAndCanGetANewOneOnceActiveAgain() {
        var admin = openSession("ADMIN").browser();
        var member = eligibleMember(admin, "Départ Club");
        var card = generated(admin, member);
        var detail = json(expected(admin.get(MEMBERS + "/" + member), HttpStatus.OK));
        var fields = memberFields("Départ Club", detail.get("phone").asString());
        fields.put("status", "FORMER");
        fields.put("version", detail.get("version").asInt());
        expected(admin.patch(MEMBERS + "/" + member, body(fields)), HttpStatus.OK);
        var row = jdbc.queryForMap(
                "select status, revocation_reason from membership_card where id = ?::uuid",
                card.get("id").asString());
        assertThat(row).containsAllEntriesOf(Map.of("status", "REVOKED", "revocation_reason", "LEFT_CLUB"));

        // Retour « Actif » : la carte reste révoquée ; une nouvelle peut être générée.
        detail = json(expected(admin.get(MEMBERS + "/" + member), HttpStatus.OK));
        fields.put("status", "ACTIVE");
        fields.put("version", detail.get("version").asInt());
        expected(admin.patch(MEMBERS + "/" + member, body(fields)), HttpStatus.OK);
        assertThat(jdbc.queryForObject(
                        "select status from membership_card where id = ?::uuid",
                        String.class,
                        card.get("id").asString()))
                .isEqualTo("REVOKED");
        assertThat(generate(admin, member).status()).isEqualTo(201);
    }

    @Test
    void revokedCardKeepsItsQrOnTheBoardPreview() {
        var admin = openSession("ADMIN").browser();
        var member = eligibleMember(admin, "Aperçu Révoqué");
        var card = generated(admin, member);
        expected(
                admin.post("/api/admin/cards/" + card.get("id").asString() + "/revoke", "{\"reason\":\"LOST\"}"),
                HttpStatus.OK);
        var view = json(expected(admin.get(MEMBERS + "/" + member + "/card"), HttpStatus.OK));
        assertThat(view.get("activeCard").isNull()).isTrue();
        assertThat(view.get("qr").get("path").asString()).isNotEmpty();
        assertThat(view.get("history").get(0).get("revokedAt").asString()).isNotEmpty();
    }

    @Test
    void anonymizedMemberLosesTheCard() {
        var admin = openSession("ADMIN").browser();
        var member = eligibleMember(admin, "Effacement Carte");
        var card = generated(admin, member);
        expected(
                admin.post(
                        "/api/admin/cards/" + card.get("id").asString() + "/revoke",
                        "{\"reason\":\"LOST\",\"note\":\"Sac volé\"}"),
                HttpStatus.OK);
        expected(admin.post(MEMBERS + "/" + member + "/anonymize", "{}"), HttpStatus.OK);
        assertThat(jdbc.queryForObject(
                        "select status from membership_card where id = ?::uuid",
                        String.class,
                        card.get("id").asString()))
                .isEqualTo("REVOKED");
        // Droit à l'effacement : le nom réel ne reste sur aucune carte.
        assertThat(jdbc.queryForObject(
                        "select printed_name from membership_card where id = ?::uuid",
                        String.class,
                        card.get("id").asString()))
                .isEqualTo("Membre anonymisé");
        assertThat(jdbc.queryForObject(
                        "select revocation_note from membership_card where id = ?::uuid",
                        String.class,
                        card.get("id").asString()))
                .isNull();
    }

    @Test
    void journalShowsNumberAndReason() {
        var admin = openSession("ADMIN").browser();
        var card = generated(admin, eligibleMember(admin, "Nom Confidentiel"));
        var number = card.get("memberNumber").asString();
        expected(admin.post(CARDS + "/" + card.get("id").asString() + "/revoke", revokeBody("LOST")), HttpStatus.OK);

        assertThat(journal("card.issued")).singleElement().asString().startsWith(number + " · ");
        assertThat(journal("card.revoked")).containsExactly(number + " · motif : perdue ou volée");
    }
}
