package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1 : envoi d'une photo (formats, refus, original privé, journal, limites). */
class MediaUploadTests extends MediaIntegrationTest {

    private static final java.awt.image.BufferedImage SMALL = ImageFactory.realisticPhoto(900, 600);

    private TestHttpClient editor() {
        return openSession("EDITOR").browser();
    }

    private static long count(java.util.List<String> keys, String contains) {
        return keys.stream().filter(c -> c.contains(contains)).count();
    }

    @Test
    void editorCanUploadJpegPngOrWebpPhoto() {
        var browser = editor();
        var formats = Map.of(
                "image/jpeg", ImageFactory.jpeg(SMALL),
                "image/png", ImageFactory.png(SMALL),
                "image/webp", ImageFactory.webp(SMALL));
        for (var format : formats.entrySet()) {
            var response = send(browser, format.getValue(), "photo", format.getKey(), "ACTION");

            assertStatus(response, HttpStatus.CREATED);
            var id = idDe(response);
            assertThat(response.header("Location")).endsWith("/api/admin/media/" + id);
            assertThat(response.body())
                    .contains("\"slot\":\"ACTION\"")
                    .contains("\"ratio\":\"12:7\"")
                    .contains("\"revision\":1")
                    .contains("\"format\":\"webp\"")
                    .contains("\"format\":\"jpg\"")
                    .contains("\"missingFrDescription\":true");
        }
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(3);
    }

    @Test
    void browserDeclaredTypeAndExtensionAreIgnored() {
        var response = send(editor(), ImageFactory.jpeg(SMALL), "reçu.txt", "text/plain", "ACTION");

        assertStatus(response, HttpStatus.CREATED);
        assertThat(response.body()).contains("\"typeMime\":\"image/jpeg\"").contains("\"originalName\":\"reçu.txt\"");
    }

    @Test
    void tooLargeFileOrNonImageIsRejected() {
        var browser = editor();

        var large = send(browser, new byte[16 * 1024 * 1024], "large.jpg", "image/jpeg", "ACTION");
        assertStatus(large, HttpStatus.CONTENT_TOO_LARGE);
        assertThat(large.body()).contains("Le fichier dépasse 15 Mo").doesNotContain("2 Mo");

        var text = send(browser, "du texte".getBytes(), "note.jpg", "image/jpeg", "ACTION");
        assertStatus(text, HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        assertThat(text.body()).contains("Ce fichier n'est pas une image acceptée (JPEG, PNG, WebP).");

        assertThat(storedFiles()).isEmpty();
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isZero();
    }

    @Test
    void fakeJpegIsRejectedByItsMagicBytes() {
        var response = send(editor(), ImageFactory.fakeJpeg(), "photo.jpg", "image/jpeg", "ACTION");

        assertStatus(response, HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        assertThat(storedFiles()).isEmpty();
    }

    @Test
    void heicIsRejectedWithExplicitMessage() {
        var response = send(editor(), ImageFactory.heicHeader(), "IMG_0001.HEIC", "image/heic", "ACTION");

        assertStatus(response, HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        assertThat(response.body()).contains("Les photos HEIC doivent être converties en JPEG avant l'envoi.");
    }

    @Test
    void imageWithVeryManyPixelsIsRejected() {
        var response = send(editor(), ImageFactory.pngDeclaring(10_000, 5_000), "bomb.png", "image/png", "ACTION");

        assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body()).contains("40 millions de pixels");
    }

    @Test
    void originalIsKeptPrivateAndNeverExposed() {
        var browser = editor();
        var response = send(browser, ImageFactory.jpegWithExif(SMALL, 1, true), "photo.jpg", "image/jpeg", "ACTION");
        assertStatus(response, HttpStatus.CREATED);
        var id = idDe(response);

        var keys = storedFiles();
        assertThat(keys).anyMatch(c -> c.startsWith("private/") && c.endsWith(id + ".jpg"));
        assertThat(count(keys, "private/")).as("original + aperçu complet").isEqualTo(2);
        // Aucune réponse de l'API ne mentionne l'original.
        assertThat(response.body()).doesNotContain("privateItem");
        assertThat(browser.get("/api/admin/media/" + id).body()).doesNotContain("privateItem");
        // L'original est lui aussi débarrassé de ses métadonnées (FR-017).
        var original =
                keys.stream().filter(c -> c.startsWith("private/")).findFirst().orElseThrow();
        assertThat(ImageFactory.metadata(content(original))).isEmpty();
        // La base ne garde la clé privée que dans cle_original, jamais dans les versions publiques.
        assertThat(jdbc.queryForObject("select variants::text from media", String.class))
                .doesNotContain("privateItem");
    }

    @Test
    void noPublicFileCarriesGps() {
        var response = send(editor(), ImageFactory.jpegWithExif(SMALL, 6, true), "photo.jpg", "image/jpeg", "ACTION");
        assertStatus(response, HttpStatus.CREATED);

        for (var key : storedFiles()) {
            assertThat(ImageFactory.containsGps(content(key))).as(key).isFalse();
        }
    }

    @Test
    void moreThanTwentyUploadsPerMinuteAreRejected() {
        var browser = editor();
        var lowercase = ImageFactory.jpeg(ImageFactory.realisticPhoto(64, 64));
        for (int i = 0; i < 20; i++) {
            assertStatus(uploadPhoto(browser, lowercase, "PORTRAIT"), HttpStatus.CREATED);
        }

        var twentyEtUnieme = uploadPhoto(browser, lowercase, "PORTRAIT");

        assertStatus(twentyEtUnieme, HttpStatus.TOO_MANY_REQUESTS);
        assertThat(twentyEtUnieme.header("Retry-After")).isNotNull();
        // Un autre utilisateur n'est pas concerné.
        assertStatus(uploadPhoto(editor(), lowercase, "PORTRAIT"), HttpStatus.CREATED);
    }

    @Test
    void allUploadRoutesRespondWith401WithoutSession() {
        var anonyme = browser();

        assertThat(uploadPhoto(anonyme, ImageFactory.jpeg(SMALL), "ACTION").status())
                .isEqualTo(401);
        assertThat(anonyme.get("/api/admin/media/" + java.util.UUID.randomUUID())
                        .status())
                .isEqualTo(401);
        assertThat(storedFiles()).isEmpty();
    }

    @Test
    void uploadIsAudited() {
        var session = openSession("EDITOR");
        var response =
                send(session.browser(), ImageFactory.jpeg(SMALL), "../../etc/photo\u0007.jpg", "image/jpeg", "ACTION");
        assertStatus(response, HttpStatus.CREATED);

        assertThat(auditLogActions()).contains("media.uploaded");
        var label = auditLogLabels("media.uploaded").get(0);
        assertThat(label).isEqualTo("photo.jpg (ACTION)"); // nom assaini, sans chemin ni caractère de contrôle
        assertThat(journal("media.uploaded")).containsExactly("photo.jpg"); // SPEC 011.1 : le nom, sans l'emplacement
        assertThat(label).doesNotContain("privateItem").doesNotContain(MEDIA.toString());
        assertThat(jdbc.queryForObject(
                        "select user_id from audit_log where action = 'media.uploaded'", java.util.UUID.class))
                .isEqualTo(session.id());
    }

    @Test
    void twoUploadsOfSameFileGiveTwoMedia() {
        var browser = editor();
        var bytes = ImageFactory.jpeg(SMALL);

        var first = idDe(uploadPhoto(browser, bytes, "ACTION"));
        var second = idDe(uploadPhoto(browser, bytes, "ACTION"));

        assertThat(first).isNotEqualTo(second);
        var keys = storedFiles();
        assertThat(count(keys, first.toString()))
                .isEqualTo(count(keys, second.toString()))
                .isGreaterThan(1);
    }

    @Test
    void editorCannotUploadClubLogoButAdminCan() {
        var refusal = uploadPhoto(editor(), ImageFactory.jpeg(SMALL), "CLUB_LOGO");
        assertStatus(refusal, HttpStatus.FORBIDDEN);
        assertThat(refusal.body()).contains("Accès réservé aux administrateurs.");
        assertThat(storedFiles()).isEmpty();

        var accepted = uploadPhoto(openSession("ADMIN").browser(), ImageFactory.jpeg(SMALL), "CLUB_LOGO");
        assertStatus(accepted, HttpStatus.CREATED);
    }

    @Test
    void unknownSlotIsRejected() {
        var response = uploadPhoto(editor(), ImageFactory.jpeg(SMALL), "N_IMPORTE_QUOI");

        assertThat(response.status()).isEqualTo(400);
        assertThat(storedFiles()).isEmpty();
    }

    @Test
    void unknownMediaRespondsWith404() {
        var response = editor().get("/api/admin/media/" + java.util.UUID.randomUUID());

        assertStatus(response, HttpStatus.NOT_FOUND);
    }

    @Test
    void pickerPreviewIsLargestJpegVersionUpTo960() {
        // 900 × 600 : la zone fait 900 px, donc seule la version de 480 px existe (jamais d'agrandissement).
        var response = uploadPhoto(editor(), ImageFactory.jpeg(SMALL), "ACTION");

        assertThat(response.body()).containsPattern("\"preview\":\"/media/\\d{4}/\\d{2}/[0-9a-f-]{36}-r1-480\\.jpg\"");
    }

    @Test
    void fullPreviewShowsWholePhotoAndStaysReservedToLoggedInUsers() throws Exception {
        var browser = editor();
        // 4:3, donc plus haute que le 12:7 de l'emplacement : l'aperçu complet garde tout, le recadrage par défaut non.
        var response = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1600, 1200)), "ACTION");
        var id = idDe(response);
        assertThat(response.body()).contains("\"previewComplete\":\"/api/admin/media/" + id + "/preview\"");

        var preview = browser.getBytes("/api/admin/media/" + id + "/preview");

        assertThat(preview.status()).isEqualTo(200);
        var image = javax.imageio.ImageIO.read(new java.io.ByteArrayInputStream(preview.bytes()));
        assertThat(image.getWidth()).isEqualTo(960);
        assertThat(image.getHeight()).isEqualTo(720); // 4:3 : la photo entière, pas la zone 12:7
        assertThat(preview.header("Cache-Control")).contains("private");
        assertThat(browser.get("/api/admin/media/" + id).body()).doesNotContain("-apercu.jpg");
        assertThat(browser().get("/api/admin/media/" + id + "/preview").status())
                .isEqualTo(401);
    }

    @Test
    void editorCanNeitherModifyNorDeleteClubLogo() {
        var admin = openSession("ADMIN").browser();
        var logo = uploadPhoto(admin, ImageFactory.jpeg(SMALL), "CLUB_LOGO");
        var id = idDe(logo);
        var editor = editor();

        var modification =
                editor.patch("/api/admin/media/" + id, "{\"version\":" + versionDe(logo) + ",\"altFr\":\"Détourné\"}");
        var deletion = editor.call("DELETE", "/api/admin/media/" + id, "");

        assertStatus(modification, HttpStatus.FORBIDDEN);
        assertStatus(deletion, HttpStatus.FORBIDDEN);
        assertThat(jdbc.queryForObject("select alt_fr from media", String.class))
                .isNull();
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(1);
        // L'administrateur, lui, le peut.
        assertStatus(
                admin.patch("/api/admin/media/" + id, "{\"version\":" + versionDe(logo) + ",\"altFr\":\"Logo\"}"),
                HttpStatus.OK);
        assertStatus(admin.call("DELETE", "/api/admin/media/" + id, ""), HttpStatus.NO_CONTENT);
    }

    @Test
    void bidirectionalCharactersOfNameAreRemoved() {
        var browser = editor();

        var response =
                send(browser, ImageFactory.jpeg(SMALL), "photo\u202Egpj.exe\u2066\u2029.jpg", "image/jpeg", "ACTION");

        assertStatus(response, HttpStatus.CREATED);
        assertThat(response.body()).contains("\"originalName\":\"photogpj.exe.jpg\"");
        assertThat(auditLogLabels("media.uploaded").get(0)).isEqualTo("photogpj.exe.jpg (ACTION)");
    }

    @Test
    void moreThanTwentyCropsPerMinuteAreRejected() {
        var browser = editor();
        var created = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(600, 400)), "ACTION");
        var id = idDe(created);
        int version = versionDe(created);
        // 1 envoi + 19 recadrages = 20 opérations de la minute ; le recadrage suivant est refusé.
        for (int i = 0; i < 19; i++) {
            var zone = "{\"version\":%d,\"crop\":{\"x\":%d,\"y\":0,\"w\":300,\"h\":175}}".formatted(version, i);
            var response = browser.patch("/api/admin/media/" + id, zone);
            assertStatus(response, HttpStatus.OK);
            version = versionDe(response);
        }

        var too = browser.patch(
                "/api/admin/media/" + id,
                "{\"version\":%d,\"crop\":{\"x\":50,\"y\":50,\"w\":300,\"h\":175}}".formatted(version));

        assertStatus(too, HttpStatus.TOO_MANY_REQUESTS);
        assertThat(too.header("Retry-After")).isNotNull();
    }
}
