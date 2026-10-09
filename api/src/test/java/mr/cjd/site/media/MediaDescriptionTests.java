package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.common.Language;
import mr.cjd.site.media.api.MediaApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US2 : descriptions FR / AR, règle de publication, repère de description absente (FR-009, principe V). */
class MediaDescriptionTests extends MediaIntegrationTest {

    @Autowired
    private MediaApi api;

    private TestHttpClient.Reply newMedia(TestHttpClient browser) {
        return uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(900, 600)), "ACTION");
    }

    private static String body(int version, String fields) {
        return "{\"version\":" + version + (fields.isEmpty() ? "" : "," + fields) + "}";
    }

    @Test
    void withoutFrDescriptionFlagsMediaWithoutDescription() {
        var browser = openSession("EDITOR").browser();
        var empty = idDe(newMedia(browser));
        var spaces = newMedia(browser);
        var describes = newMedia(browser);
        var spacesId = idDe(spaces);
        var describedId = idDe(describes);
        assertStatus(
                browser.patch("/api/admin/media/" + spacesId, body(versionDe(spaces), "\"altFr\":\"   \"")),
                HttpStatus.OK);
        assertStatus(
                browser.patch(
                        "/api/admin/media/" + describedId,
                        body(versionDe(describes), "\"altFr\":\"Les jeunes du club\"")),
                HttpStatus.OK);

        var flagged = api.withoutFrDescription(List.of(empty, spacesId, describedId, UUID.randomUUID()));

        assertThat(flagged).isEqualTo(Set.of(empty, spacesId)); // vide et espaces seuls ; l'inconnu est ignoré
    }

    @Test
    void publicationDependsOnlyOnFrenchDescription() {
        var browser = openSession("EDITOR").browser();
        var created = newMedia(browser);
        var id = idDe(created);

        // Description française seule : la règle de publication est satisfaite, l'arabe manque sans bloquer.
        var response =
                browser.patch("/api/admin/media/" + id, body(versionDe(created), "\"altFr\":\"Les jeunes du club\""));

        assertStatus(response, HttpStatus.OK);
        assertThat(response.body())
                .contains("\"altFr\":\"Les jeunes du club\"")
                .contains("\"missingFrDescription\":false")
                .contains("\"missingArDescription\":true");
        assertThat(api.withoutFrDescription(List.of(id))).isEmpty();
    }

    @Test
    void publicImageRendersLanguageDescription() {
        var browser = openSession("EDITOR").browser();
        var created = newMedia(browser);
        var id = idDe(created);
        assertStatus(
                browser.patch(
                        "/api/admin/media/" + id,
                        body(versionDe(created), "\"altFr\":\"Les jeunes du club\",\"altAr\":\"شباب النادي\"")),
                HttpStatus.OK);

        var fr = api.image(id, Language.FR);
        var ar = api.image(id, Language.AR);

        assertThat(fr.alt()).isEqualTo("Les jeunes du club");
        assertThat(fr.missingAlt()).isFalse();
        assertThat(ar.alt()).isEqualTo("شباب النادي");
        assertThat(ar.missingAlt()).isFalse();
    }

    @Test
    void arabicPublicImageWithoutDescriptionCarriesPlaceholder() {
        var browser = openSession("EDITOR").browser();
        var created = newMedia(browser);
        var id = idDe(created);
        assertStatus(
                browser.patch("/api/admin/media/" + id, body(versionDe(created), "\"altFr\":\"Les jeunes du club\"")),
                HttpStatus.OK);

        var ar = api.image(id, Language.AR);

        // Rien n'est inventé : l'API signale l'absence, c'est le site qui affiche le repère.
        assertThat(ar.alt()).isEmpty();
        assertThat(ar.missingAlt()).isTrue();
        assertThat(api.image(id, Language.FR).missingAlt()).isFalse();
    }

    @Test
    void descriptionOverThreeHundredCharactersIsRejected() {
        var browser = openSession("EDITOR").browser();
        var created = newMedia(browser);
        var id = idDe(created);

        var too = browser.patch(
                "/api/admin/media/" + id, body(versionDe(created), "\"altFr\":\"" + "a".repeat(301) + "\""));
        assertStatus(too, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(too.body()).contains("\"field\":\"altFr\"").contains("300 caractères");

        var limit = browser.patch(
                "/api/admin/media/" + id, body(versionDe(created), "\"altFr\":\"" + "a".repeat(300) + "\""));
        assertStatus(limit, HttpStatus.OK);
    }

    @Test
    void twoConcurrentUpdatesGive409() {
        var marie = openSession("EDITOR");
        var omar = openSession("EDITOR");
        var created = newMedia(marie.browser());
        var id = idDe(created);
        int version = versionDe(created);
        // Marie et Omar ont tous deux lu la version 0.
        assertStatus(
                marie.browser().patch("/api/admin/media/" + id, body(version, "\"altFr\":\"Version de Marie\"")),
                HttpStatus.OK);

        var losing = omar.browser().patch("/api/admin/media/" + id, body(version, "\"altFr\":\"Version d'Omar\""));

        assertStatus(losing, HttpStatus.CONFLICT);
        assertThat(losing.body()).contains("\"updatedBy\":\"Membre de test\"").contains("\"updatedAt\"");
        assertThat(jdbc.queryForObject("select alt_fr from media", String.class))
                .isEqualTo("Version de Marie");
    }

    @Test
    void absentFieldsAreNotModifiedAndNullClearsField() {
        var browser = openSession("EDITOR").browser();
        var created = newMedia(browser);
        var id = idDe(created);
        var step1 = browser.patch(
                "/api/admin/media/" + id, body(versionDe(created), "\"altFr\":\"Français\",\"altAr\":\"عربي\""));
        var step2 = browser.patch("/api/admin/media/" + id, body(versionDe(step1), "\"altAr\":null"));

        assertStatus(step2, HttpStatus.OK);
        assertThat(step2.body()).contains("\"altFr\":\"Français\"").contains("\"altAr\":null");
    }

    @Test
    void requestWithoutVersionOrWithWrongTypeIsRejected() {
        var browser = openSession("EDITOR").browser();
        var created = newMedia(browser);
        var id = idDe(created);

        assertThat(browser.patch("/api/admin/media/" + id, "{\"altFr\":\"x\"}").status())
                .isEqualTo(400);
        assertThat(browser.patch("/api/admin/media/" + id, body(versionDe(created), "\"altFr\":42"))
                        .status())
                .isEqualTo(400);
        assertThat(browser.patch("/api/admin/media/" + UUID.randomUUID(), body(0, "\"altFr\":\"x\""))
                        .status())
                .isEqualTo(404);
    }

    @Test
    void patchWithoutSessionRespondsWith401() {
        var created = newMedia(openSession("EDITOR").browser());

        var response = browser().patch("/api/admin/media/" + idDe(created), body(0, "\"altFr\":\"x\""));

        assertThat(response.status()).isEqualTo(401);
    }

    @Test
    void editorCanDescribeAndDescriptionsAreAudited() {
        var editor = openSession("EDITOR");
        var created = newMedia(editor.browser());
        var id = idDe(created);

        var response = editor.browser()
                .patch("/api/admin/media/" + id, body(versionDe(created), "\"altFr\":\"Les jeunes du club\""));

        assertStatus(response, HttpStatus.OK);
        assertThat(auditLogActions()).contains("media.uploaded", "media.described");
        assertThat(jdbc.queryForObject("select user_id from audit_log where action = 'media.described'", UUID.class))
                .isEqualTo(editor.id());
        assertThat(auditLogLabels("media.described").get(0)).doesNotContain("Les jeunes du club"); // pas le texte saisi
    }
}
