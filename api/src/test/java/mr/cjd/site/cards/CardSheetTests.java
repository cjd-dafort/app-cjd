package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.Collections;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * SPEC 021, T040 : planche A4 par l'API (FR-007). La mise en page (10 par page, versos en miroir, traits de coupe) est
 * vérifiée par {@code CardRenderingTests} ; ici, la route, ses refus et son journal.
 */
class CardSheetTests extends CardsIntegrationTest {

    static final String SHEET = CARDS + "/sheet.pdf";

    String ids(java.util.List<String> ids) {
        return "{\"cardIds\":["
                + String.join(",", ids.stream().map(id -> "\"" + id + "\"").toList()) + "]}";
    }

    @Test
    void sheetOfActiveCardsIsAPdfAndIsLogged() {
        var admin = openSession("ADMIN").browser();
        var ids = new ArrayList<String>();
        for (int i = 0; i < 3; i++) {
            ids.add(generated(admin, eligibleMember(admin, "Planche " + i))
                    .get("id")
                    .asString());
        }
        var before = jdbc.queryForObject(
                "select count(*) from audit_log where action = 'card.sheet.printed'", Integer.class);
        var reply = admin.post(SHEET, ids(ids));
        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.header("Content-Type")).startsWith("application/pdf");
        assertThat(reply.header("Cache-Control")).contains("no-store");
        assertThat(reply.body()).startsWith("%PDF");
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'card.sheet.printed'", Integer.class))
                .isEqualTo(before + 1);
    }

    @Test
    void revokedCardEmptyOrTooLargeSelectionIsRefused() {
        var admin = openSession("ADMIN").browser();
        var revoked = generated(admin, eligibleMember(admin, "Planche Révoquée"))
                .get("id")
                .asString();
        expected(admin.post(CARDS + "/" + revoked + "/revoke", "{\"reason\":\"ERROR\"}"), HttpStatus.OK);
        assertThat(admin.post(SHEET, ids(java.util.List.of(revoked))).status()).isEqualTo(422);
        assertThat(admin.post(SHEET, ids(java.util.List.of())).status()).isEqualTo(422);
        var tooMany = Collections.nCopies(101, UUID.randomUUID().toString());
        assertThat(admin.post(SHEET, ids(tooMany)).status()).isEqualTo(422);
    }
}
