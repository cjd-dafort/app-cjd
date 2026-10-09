package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.media.ImageFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** US3 : la photo de l'accroche (3:2, descriptions FR et AR) ; l'ancienne reste en ligne tant que la nouvelle n'est pas publiée. */
class HeroPhotoTests extends HeroIntegrationTest {

    @Autowired
    private CacheManager caches;

    private static String messagePhoto(JsonNode problem) {
        for (var error : problem.get("errors")) {
            if (error.get("field").asText().equals("photoId")) {
                return error.get("message").asText();
            }
        }
        return null;
    }

    private UUID describedPhoto(TestHttpClient admin, String altFr, String altAr) {
        var photo = heroPhoto(admin);
        expected(describe(admin, photo, altFr, altAr), HttpStatus.OK);
        return photo;
    }

    private void clearPublicCache() {
        caches.getCache("hero-public").clear();
    }

    @Test
    void slotIsImposed() {
        var admin = openSession("ADMIN").browser();
        var uneAction = idDe(uploadPhoto(admin, ImageFactory.jpeg(ImageFactory.realisticPhoto(1200, 800)), "ACTION"));

        var otherSlot = save(admin, frenchInput().version(0).photo(uneAction));
        var unknown = save(admin, frenchInput().version(0).photo(UUID.randomUUID()));

        expected(otherSlot, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(otherSlot))).isEqualTo("Cette photo n'est pas prévue pour l'accroche");
        expected(unknown, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(unknown))).isEqualTo("Photo inconnue");
        assertThat(jdbc.queryForObject("select draft is null from hero", Boolean.class))
                .isTrue();
    }

    @Test
    void heroPhotoCanBeSaved() {
        var admin = openSession("ADMIN").browser();
        var photo = heroPhoto(admin); // sans description : enregistrable, pas publiable

        var response = save(admin, frenchInput().version(0).photo(photo));

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("working").get("photoId").asText()).isEqualTo(photo.toString());
        assertThat(json(response).get("publishedPhotoId").isNull()).isTrue();
    }

    @Test
    void photoRequiredToPublish() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(admin, frenchInput());

        var response = publish(admin, version);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(response))).isEqualTo("Choisissez une photo pour publier");
        assertThat(json(readPublic("fr")).get("title").isNull()).isTrue();
    }

    @Test
    void missingFrDescription() {
        var admin = openSession("ADMIN").browser();
        var photo = describedPhoto(admin, null, "وصف");
        var version = saveAndReadVersion(admin, frenchInput().photo(photo)); // l'enregistrement reste possible

        var response = publish(admin, version);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(response))).isEqualTo("Description française manquante");
    }

    @Test
    void missingArDescription() {
        var admin = openSession("ADMIN").browser();
        var photo = describedPhoto(admin, "Les jeunes du club", null);
        var version = saveAndReadVersion(admin, frenchInput().photo(photo));

        var response = publish(admin, version);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(response))).isEqualTo("Description arabe manquante");
        assertThat(json(readPublic("fr")).get("photo").isNull()).isTrue();
    }

    @Test
    void whitespaceOnlyDescriptionCountsAsMissing() {
        var admin = openSession("ADMIN").browser();
        var photo = describedPhoto(admin, "   ", "وصف");
        var version = saveAndReadVersion(admin, frenchInput().photo(photo));

        var response = publish(admin, version);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(response))).isEqualTo("Description française manquante");
    }

    @Test
    void publishedPhoto() {
        var admin = openSession("ADMIN").browser();
        var photo = describedPhoto(admin, "Les jeunes du club", "شباب النادي");
        var version = saveAndReadVersion(admin, frenchInput().photo(photo));

        var response = publish(admin, version);

        expected(response, HttpStatus.OK);
        var fr = json(readPublic("fr")).get("photo");
        var ar = json(readPublic("ar")).get("photo");
        assertThat(fr.get("alt").asText()).isEqualTo("Les jeunes du club");
        assertThat(fr.get("missingAlt").asBoolean()).isFalse();
        assertThat(ar.get("alt").asText()).isEqualTo("شباب النادي"); // la description arabe, jamais la française
        assertThat(fr.get("src").asText()).contains(photo.toString()).doesNotContain("privateItem");
        assertThat(fr.get("srcsetWebp").asText()).contains("480w");
        assertThat(fr.get("width").asInt()).isPositive();
        assertThat(json(response).get("hero").get("publishedPhotoId").asText()).isEqualTo(photo.toString());
    }

    @Test
    void oldPhotoUntilPublished() {
        var admin = openSession("ADMIN").browser();
        var old = describedPhoto(admin, "Ancienne photo", "صورة قديمة");
        var version = saveAndReadVersion(admin, frenchInput().photo(old));
        expected(publish(admin, version), HttpStatus.OK);
        var fresh = describedPhoto(admin, "Nouvelle photo", "صورة جديدة");

        saveAndReadVersion(admin, frenchInput().photo(fresh)); // enregistrée, pas publiée

        var exposed = json(readPublic("fr")).get("photo");
        assertThat(exposed.get("src").asText()).contains(old.toString()).doesNotContain(fresh.toString());
        var admin2 = json(readAdmin(admin));
        assertThat(admin2.get("working").get("photoId").asText()).isEqualTo(fresh.toString());
        assertThat(admin2.get("publishedPhotoId").asText()).isEqualTo(old.toString());
        assertThat(admin2.get("status").asText()).isEqualTo("PUBLISHED_MODIFIED");
    }

    @Test
    void newPhotoAppearsAfterPublication() {
        var admin = openSession("ADMIN").browser();
        var old = describedPhoto(admin, "Ancienne photo", "صورة قديمة");
        expected(publish(admin, saveAndReadVersion(admin, frenchInput().photo(old))), HttpStatus.OK);
        var fresh = describedPhoto(admin, "Nouvelle photo", "صورة جديدة");
        var version = saveAndReadVersion(admin, frenchInput().photo(fresh));

        expected(publish(admin, version), HttpStatus.OK);

        assertThat(json(readPublic("fr")).get("photo").get("src").asText()).contains(fresh.toString());
    }

    @Test
    void nothingPublished() {
        assertThat(json(readPublic("fr")).get("photo").isNull()).isTrue();
    }

    @Test
    void draftPhotoRemovedFromStorage() {
        var admin = openSession("ADMIN").browser();
        var photo = describedPhoto(admin, "Photo", "صورة");
        saveAndReadVersion(admin, frenchInput().photo(photo));
        var token = tokenPreview(admin);
        jdbc.update(
                "delete from media where id = ?", photo); // le brouillon n'a pas de clé étrangère : le média disparaît

        var response = readPublic("fr", token);

        expected(response, HttpStatus.OK); // jamais d'exception ni d'image cassée : pas de photo
        assertThat(json(response).get("photo").isNull()).isTrue();
        assertThat(json(response).get("preview").asBoolean()).isTrue();
    }

    @Test
    void previewShowsDraftPhoto() {
        var admin = openSession("ADMIN").browser();
        var photo = describedPhoto(admin, "Photo", "صورة");
        saveAndReadVersion(admin, frenchInput().photo(photo));

        var response = readPublic("fr", tokenPreview(admin));

        assertThat(json(response).get("photo").get("src").asText()).contains(photo.toString());
        assertThat(json(readPublic("fr")).get("photo").isNull()).isTrue();
    }

    @Test
    void onlinePhotoDescription() {
        // FR-018 : description et recadrage appartiennent au média ; modifiés sur la photo en ligne, ils s'appliquent
        // au site sans nouvelle publication (dérogation assumée au principe VI, R-15).
        var admin = openSession("ADMIN").browser();
        var photo = describedPhoto(admin, "Description d'origine", "الوصف الأصلي");
        expected(publish(admin, saveAndReadVersion(admin, frenchInput().photo(photo))), HttpStatus.OK);
        assertThat(json(readPublic("ar")).get("photo").get("alt").asText()).isEqualTo("الوصف الأصلي");

        expected(describe(admin, photo, null, "الوصف المصحَّح"), HttpStatus.OK);
        clearPublicCache(); // au plus 30 s d'attente sinon (expiration du cache)

        assertThat(json(readPublic("ar")).get("photo").get("alt").asText()).isEqualTo("الوصف المصحَّح");
        assertThat(json(readPublic("fr")).get("photo").get("alt").asText()).isEqualTo("Description d'origine");
    }

    @Test
    void unpublishedPhotoDescriptionChangesNothingOnline() {
        var admin = openSession("ADMIN").browser();
        var online = describedPhoto(admin, "En ligne", "على الخط");
        expected(publish(admin, saveAndReadVersion(admin, frenchInput().photo(online))), HttpStatus.OK);
        var inPreparation = describedPhoto(admin, "En préparation", "قيد التحضير");
        saveAndReadVersion(admin, frenchInput().photo(inPreparation));

        expected(describe(admin, inPreparation, "Description modifiée", "وصف معدل"), HttpStatus.OK);
        clearPublicCache();

        var exposed = json(readPublic("fr")).get("photo");
        assertThat(exposed.get("alt").asText()).isEqualTo("En ligne");
        assertThat(exposed.get("src").asText()).contains(online.toString());
    }

    @Test
    void publishedPhotoId() {
        var admin = openSession("ADMIN").browser();
        assertThat(json(readAdmin(admin)).get("publishedPhotoId").isNull()).isTrue();
        var photo = describedPhoto(admin, "Photo", "صورة");
        expected(publish(admin, saveAndReadVersion(admin, frenchInput().photo(photo))), HttpStatus.OK);
        assertThat(json(readAdmin(admin)).get("publishedPhotoId").asText()).isEqualTo(photo.toString());

        var other = describedPhoto(admin, "Autre", "أخرى");
        saveAndReadVersion(admin, frenchInput().photo(other));

        var after = json(readAdmin(admin));
        assertThat(after.get("publishedPhotoId").asText())
                .isEqualTo(photo.toString()); // inchangé : seule la publication le change
        assertThat(after.get("working").get("photoId").asText()).isEqualTo(other.toString());
    }

    private String tokenPreview(TestHttpClient admin) {
        var url = json(admin.get("/api/admin/hero/preview?lang=fr")).get("url").asText();
        return url.substring(url.indexOf("preview=") + "preview=".length());
    }
}
