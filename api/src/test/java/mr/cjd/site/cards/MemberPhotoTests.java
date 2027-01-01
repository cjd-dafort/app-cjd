package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.media.api.PrivateDocuments;
import mr.cjd.site.members.domain.MemberPhotoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

/** SPEC 021.2 : original conservé, cadrage 4:5, recadrage, retrait et « Annuler ». */
class MemberPhotoTests extends CardsIntegrationTest {

    @Autowired
    private MemberPhotoService photos;

    @Autowired
    private PrivateDocuments documents;

    @Autowired
    private JdbcTemplate jdbc;

    private static String path(UUID id) {
        return MEMBERS + "/" + id + "/photo";
    }

    private JsonNode upload(TestHttpClient browser, UUID id) {
        return json(expected(
                browser.putFile(path(id) + "?x=0&y=10&w=300&h=375", "file", "p.jpg", "image/jpeg", portrait()),
                HttpStatus.OK));
    }

    private static BufferedImage image(TestHttpClient.BytesReply reply) throws IOException {
        assertThat(reply.status()).isEqualTo(200);
        return ImageIO.read(new ByteArrayInputStream(reply.bytes()));
    }

    private TestHttpClient.Reply undo(TestHttpClient browser, UUID id, JsonNode status) {
        return browser.post(
                path(id) + "/undo",
                body(Map.of("revision", status.get("revision").asInt())));
    }

    @Test
    void keepsTheOriginalAndShowsTheChosenFourByFiveZone() throws IOException {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Photo cadrée");
        var code = generated(admin, id).get("verificationCode").asString();

        upload(admin, id);

        var shown = image(admin.getBytes(path(id)));
        assertThat(shown.getWidth()).isEqualTo(512);
        assertThat(shown.getHeight()).isEqualTo(640);
        assertThat(image(admin.getBytes(path(id) + "/original")).getHeight()).isEqualTo(400);
        var framing = json(expected(admin.get(path(id) + "/framing"), HttpStatus.OK));
        assertThat(framing.get("width").asInt()).isEqualTo(300);
        assertThat(framing.get("crop").get("h").asInt()).isEqualTo(375);

        expected(admin.put(path(id) + "/framing", body(Map.of("x", 50, "y", 50, "w", 200, "h", 250))), HttpStatus.OK);

        assertThat(json(admin.get(path(id) + "/framing")).get("crop").get("w").asInt())
                .isEqualTo(200);
        assertThat(image(admin.getBytes(path(id) + "/original")).getWidth()).isEqualTo(300);
        var card = json(expected(admin.get(MEMBERS + "/" + id + "/card"), HttpStatus.OK));
        assertThat(card.get("activeCard").get("verificationCode").asString()).isEqualTo(code);
    }

    @Test
    void refusesAWrongZoneAndAHeavyFile() {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Photo refusée");
        upload(admin, id);

        assertThat(admin.put(path(id) + "/framing", body(Map.of("x", 0, "y", 0, "w", 200, "h", 200)))
                        .status())
                .isEqualTo(422);
        assertThat(admin.put(path(id) + "/framing", body(Map.of("x", 200, "y", 0, "w", 200, "h", 250)))
                        .status())
                .isEqualTo(422);
        var heavy = new byte[5 * 1024 * 1024 + 1];
        assertThat(admin.putFile(path(id) + "?x=0&y=0&w=100&h=125", "file", "p.jpg", "image/jpeg", heavy)
                        .status())
                .isEqualTo(413);
    }

    @Test
    void removalAndChangeCanBeUndoneOnce() {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Photo annulable");
        var first = upload(admin, id);

        var removed = json(expected(admin.call("DELETE", path(id), ""), HttpStatus.OK));
        assertThat(removed.get("hasPhoto").asBoolean()).isFalse();
        assertThat(admin.getBytes(path(id)).status()).isEqualTo(404);
        var restored = json(expected(undo(admin, id, removed), HttpStatus.OK));
        assertThat(restored.get("hasPhoto").asBoolean()).isTrue();
        assertThat(admin.getBytes(path(id) + "/original").status()).isEqualTo(200);
        assertThat(undo(admin, id, removed).status()).isEqualTo(409);

        // Photo changée entre-temps : l'ancienne annulation ne passe plus.
        upload(admin, id);
        assertThat(undo(admin, id, first).status()).isEqualTo(409);

        // Une autre personne ne l'annule pas.
        var changed = upload(admin, id);
        var treasurer = openSession("TREASURER").browser();
        assertThat(undo(treasurer, id, changed).status()).isEqualTo(409);
    }

    @Test
    void undoingAFirstPhotoBringsTheInitialsBack() {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Première photo");

        expected(undo(admin, id, upload(admin, id)), HttpStatus.OK);

        assertThat(admin.getBytes(path(id)).status()).isEqualTo(404);
    }

    @Test
    void aFormerMemberKeepsNoNewPhotoAndDeletionRemovesEverything() {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Photo ancien");
        upload(admin, id);
        expected(editMember(admin, id, Map.of("status", "FORMER")), HttpStatus.OK);

        assertThat(admin.putFile(path(id) + "?x=0&y=0&w=100&h=125", "file", "p.jpg", "image/jpeg", portrait())
                        .status())
                .isEqualTo(409);
        var files = files(id);
        expected(admin.post(MEMBERS + "/" + id + "/anonymize", "{}"), HttpStatus.OK);
        assertThat(files).noneMatch(this::stored);
        assertThat(admin.getBytes(path(id)).status()).isEqualTo(404);
        assertThat(admin.getBytes(path(id) + "/original").status()).isEqualTo(404);
    }

    @Test
    void purgeForgetsOnlyExpiredStates() {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Photo purgée");
        upload(admin, id);
        var files = files(id);
        var removed = json(expected(admin.call("DELETE", path(id), ""), HttpStatus.OK));

        photos.purgeExpired();

        assertThat(files).allMatch(this::stored);
        expire(id);
        assertThat(undo(admin, id, removed).status()).isEqualTo(409);
        photos.purgeExpired();
        assertThat(files).noneMatch(this::stored);
    }

    @Test
    void anUndoNeverGivesAFormerMemberAPhotoBack() {
        var admin = openSession("ADMIN").browser();
        var id = eligibleMember(admin, "Photo ancien annulée");
        upload(admin, id);
        var removed = json(expected(admin.call("DELETE", path(id), ""), HttpStatus.OK));
        expected(editMember(admin, id, Map.of("status", "FORMER")), HttpStatus.OK);

        assertThat(undo(admin, id, removed).status()).isEqualTo(409);
    }

    private List<String> files(UUID id) {
        var row = jdbc.queryForMap("select photo_key, photo_original_key from member where id = ?", id);
        return List.of((String) row.get("photo_key"), (String) row.get("photo_original_key"));
    }

    private boolean stored(String key) {
        try (var in = documents.read(key)) {
            return true;
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    private void expire(UUID id) {
        jdbc.update(
                "update member_photo_undo set changed_at = changed_at - interval '1 minute' where member_id = ?", id);
    }
}
