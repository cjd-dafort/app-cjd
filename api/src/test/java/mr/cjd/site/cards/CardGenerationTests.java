package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import org.apache.pdfbox.Loader;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 021, T014 : génération (US1-2, US1-3, US1-5), fichiers et journal. */
class CardGenerationTests extends CardsIntegrationTest {

    @Test
    void treasurerGeneratesTheCardOfAnEligibleMember() throws Exception {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Aminata Sow");
        var treasurer = openSession("TREASURER").browser();
        var card = generated(treasurer, id);

        assertThat(card.get("memberNumber").asString()).matches("CJD-\\d{4}");
        assertThat(card.get("verificationCode").asString()).matches("[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}");
        assertThat(card.get("status").asString()).isEqualTo("ACTIVE");
        var end = LocalDate.of(currentYear() + 1, 8, 31)
                .atTime(23, 59, 59)
                .atZone(ZoneId.of("Africa/Nouakchott"))
                .toInstant();
        assertThat(card.get("validUntil").asString()).isEqualTo(end.toString());
        var code = card.get("verificationCode").asString().replace("-", "");
        assertThat(card.get("verificationUrl").asString()).endsWith("/v/" + code);

        // Journal : action tracée, jamais le code.
        var labels = jdbc.queryForList(
                "select label from audit_log where action = 'card.issued' and content_id = ?",
                String.class,
                card.get("id").asString());
        assertThat(labels).hasSize(1);
        assertThat(labels.getFirst()).doesNotContain(code);

        // Panneau du membre.
        var panel = json(expected(treasurer.get(MEMBERS + "/" + id + "/card"), HttpStatus.OK));
        assertThat(panel.get("activeCard").get("id").asString())
                .isEqualTo(card.get("id").asString());
        assertThat(panel.get("member").get("memberNumber").asString())
                .isEqualTo(card.get("memberNumber").asString());
        assertThat(panel.get("eligibility").get("eligible").asBoolean()).isTrue();

        // Fichiers.
        var pdf = treasurer.getBytes(CARDS + "/" + card.get("id").asString() + "/card.pdf");
        assertThat(pdf.status()).isEqualTo(200);
        assertThat(pdf.header("Cache-Control")).contains("no-store");
        assertThat(pdf.header("Content-Disposition"))
                .contains("carte-" + card.get("memberNumber").asString() + ".pdf");
        try (var document = Loader.loadPDF(pdf.bytes())) {
            assertThat(document.getNumberOfPages()).isEqualTo(2);
        }
        var png = treasurer.getBytes(CARDS + "/" + card.get("id").asString() + "/card.png");
        assertThat(png.status()).isEqualTo(200);
        assertThat(png.header("Content-Type")).isEqualTo("image/png");

        // Liste de l'exercice.
        var list = json(expected(treasurer.get(CARDS), HttpStatus.OK));
        assertThat(list.get("fiscalYear").asInt()).isEqualTo(currentYear());
        assertThat(list.get("cards").valueStream().map(c -> c.get("id").asString()))
                .contains(card.get("id").asString());
        assertThat(list.get("cards").get(0).get("verificationCode").isNull()).isTrue();
    }

    @Test
    void memberNumberStaysTheSameAcrossCards() {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Numéro stable");
        var first = generated(admin, id);
        var again = json(
                expected(admin.post(CARDS + "/" + first.get("id").asString() + "/reissue", "{}"), HttpStatus.CREATED));
        assertThat(again.get("memberNumber").asString())
                .isEqualTo(first.get("memberNumber").asString());
        assertThat(again.get("verificationCode").asString())
                .isNotEqualTo(first.get("verificationCode").asString());
    }

    @Test
    void secondCardForTheSameYearIsRefused() {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Doublon carte");
        generated(admin, id);
        var refused = expected(generate(admin, id), HttpStatus.CONFLICT);
        assertThat(json(refused).get("title").asString()).isEqualTo("Carte déjà émise");
    }

    @Test
    void lateMemberIsRefusedWithTheReason() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var id = member(admin, "Retard carte");
        var panel = json(expected(admin.get(MEMBERS + "/" + id + "/card"), HttpStatus.OK));
        // Pendant le délai de grâce de septembre, rien n'est encore dû.
        assumeTrue(!panel.get("eligibility").get("eligible").asBoolean());
        var refused = json(expected(generate(admin, id), HttpStatus.UNPROCESSABLE_CONTENT));
        assertThat(refused.get("detail").asString()).contains("MRU");
        assertThat(refused.get("detail").asString())
                .isEqualTo(panel.get("eligibility").get("reason").asString());
        assertThat(jdbc.queryForObject("select count(*) from membership_card where member_id = ?", Integer.class, id))
                .isZero();
    }

    @Test
    void formerMemberIsRefused() {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Ancien carte");
        jdbc.update("update member set status = 'FORMER', left_at = current_date where id = ?", id);
        var refused = json(expected(generate(admin, id), HttpStatus.UNPROCESSABLE_CONTENT));
        assertThat(refused.get("detail").asString()).contains("Ancien");
        expected(generate(admin, UUID.randomUUID()), HttpStatus.NOT_FOUND);
    }

    @Test
    void photoIsCroppedStoredPrivatelyAndRemovable() throws Exception {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Photo carte");
        var path = MEMBERS + "/" + id + "/photo";
        expected(
                admin.putFile(path + "?x=0&y=10&w=300&h=375", "file", "p.jpg", "image/jpeg", portrait()),
                HttpStatus.OK);
        var photo = admin.getBytes(path);
        assertThat(photo.status()).isEqualTo(200);
        assertThat(photo.header("Cache-Control")).contains("no-store");
        var image = javax.imageio.ImageIO.read(new java.io.ByteArrayInputStream(photo.bytes()));
        assertThat(image.getWidth() * 5).isEqualTo(image.getHeight() * 4);
        assertThat(json(expected(admin.get(MEMBERS + "/" + id + "/card"), HttpStatus.OK))
                        .get("member")
                        .get("hasPhoto")
                        .asBoolean())
                .isTrue();

        // Un fichier qui n'est pas une image.
        var refused = admin.putFile(path + "?x=0&y=0&w=100&h=125", "file", "p.pdf", "application/pdf", pdf());
        assertThat(refused.status()).isIn(415, 422);

        expected(admin.call("DELETE", path, ""), HttpStatus.OK);
        assertThat(admin.getBytes(path).status()).isEqualTo(404);
    }

    @Test
    void routesNeedASessionAndATreasurerOrAdmin() {
        var id = UUID.randomUUID();
        String[][] routes = {
            {"GET", CARDS},
            {"POST", CARDS + "/export.csv"},
            {"GET", MEMBERS + "/" + id + "/card"},
            {"POST", MEMBERS + "/" + id + "/cards"},
            {"GET", CARDS + "/" + id + "/card.pdf"},
            {"GET", CARDS + "/" + id + "/card.png"},
            {"POST", CARDS + "/sheet.pdf"},
            {"GET", CARDS + "/" + id + "/share-message"},
            {"POST", CARDS + "/" + id + "/reissue"},
            {"POST", CARDS + "/" + id + "/revoke"},
            {"PUT", MEMBERS + "/" + id + "/photo"},
            {"GET", MEMBERS + "/" + id + "/photo"},
            {"DELETE", MEMBERS + "/" + id + "/photo"},
            {"GET", MEMBERS + "/" + id + "/photo/original"},
            {"GET", MEMBERS + "/" + id + "/photo/framing"},
            {"PUT", MEMBERS + "/" + id + "/photo/framing"},
            {"POST", MEMBERS + "/" + id + "/photo/undo"},
        };
        var editor = openSession("EDITOR").browser();
        for (var route : routes) {
            assertThat(browser().call(route[0], route[1], "{}").status())
                    .as(route[0] + " " + route[1])
                    .isEqualTo(401);
            assertThat(editor.call(route[0], route[1], "{}").status())
                    .as(route[0] + " " + route[1])
                    .isEqualTo(403);
        }
    }
}
