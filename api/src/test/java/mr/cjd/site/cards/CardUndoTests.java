package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 021.1, FR-007 (US3-7) : « Annuler » après la génération d'une carte. */
class CardUndoTests extends CardsIntegrationTest {

    static String path(JsonNode card) {
        return CARDS + "/" + card.get("id").asString();
    }

    String publicStatus(JsonNode card) {
        var code = card.get("verificationCode").asString().replace("-", "");
        return json(browser().get(CardVerificationTests.PUBLIC + code))
                .get("status")
                .asString();
    }

    @Test
    void authorUndoesAndTheMemberNumberStays() {
        var treasurer = openSession("ADMIN").browser();
        var member = eligibleMember(treasurer, "Annulation Immédiate");
        var card = generated(treasurer, member);
        assertThat(treasurer.call("DELETE", path(card), "{}").status()).isEqualTo(204);
        assertThat(publicStatus(card)).isEqualTo("NOT_FOUND");
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'card.issue.undone' and content_id = ?",
                        Integer.class,
                        card.get("id").asString()))
                .isEqualTo(1);
        assertThat(generated(treasurer, member).get("memberNumber").asString())
                .isEqualTo(card.get("memberNumber").asString());
    }

    @Test
    void refusedAfterTheDelayByAnotherPersonOrOnceScanned() {
        var admin = openSession("ADMIN").browser();
        var late = generated(admin, eligibleMember(admin, "Annulation Tardive"));
        jdbc.update(
                "update membership_card set issued_at = issued_at - interval '14 seconds' where id = ?::uuid",
                late.get("id").asString());
        assertThat(admin.call("DELETE", path(late), "{}").status()).isEqualTo(409);

        var other = openSession("TREASURER").browser();
        var fresh = generated(admin, eligibleMember(admin, "Annulation Autrui"));
        assertThat(other.call("DELETE", path(fresh), "{}").status()).isEqualTo(409);
        assertThat(publicStatus(fresh)).isEqualTo("VALID");
        assertThat(admin.call("DELETE", path(fresh), "{}").status()).isEqualTo(409);
    }

    @Test
    void reissueIsNeverUndone() {
        var admin = openSession("ADMIN").browser();
        var member = eligibleMember(admin, "Annulation Réémission");
        var first = generated(admin, member);
        var second = json(expected(admin.post(path(first) + "/reissue", "{}"), HttpStatus.CREATED));
        assertThat(admin.call("DELETE", path(second), "{}").status()).isEqualTo(409);
        expected(admin.post(path(second) + "/revoke", "{\"reason\":\"LOST\"}"), HttpStatus.OK);
        var third = generated(admin, member);
        assertThat(admin.call("DELETE", path(third), "{}").status()).isEqualTo(409);
    }

    @Test
    void anonymousAndEditorAreRefused() {
        var admin = openSession("ADMIN").browser();
        var card = generated(admin, eligibleMember(admin, "Annulation Rôles"));
        var editor = openSession("EDITOR").browser();
        assertThat(editor.call("DELETE", path(card), "{}").status()).isEqualTo(403);
        var anonymous = browser();
        anonymous.get("/api/public/cards/0000");
        assertThat(anonymous.call("DELETE", path(card), "{}").status()).isIn(401, 403);
        assertThat(anonymous.withoutCsrf("DELETE", path(card), "{}").status()).isIn(401, 403);
    }
}
