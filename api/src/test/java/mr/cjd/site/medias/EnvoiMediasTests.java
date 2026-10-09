package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import mr.cjd.site.auth.ClientHttp;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1 : envoi d'une photo (formats, refus, original privé, journal, limites). */
class EnvoiMediasTests extends MediasIntegrationTest {

    private static final java.awt.image.BufferedImage PETITE = FabriqueImages.photoRealiste(900, 600);

    private ClientHttp editeur() {
        return sessionOuverte("EDITEUR").navigateur();
    }

    private static long compter(java.util.List<String> cles, String contient) {
        return cles.stream().filter(c -> c.contains(contient)).count();
    }

    @Test
    void unEditeurPeutEnvoyerUnePhotoJpegPngOuWebp() {
        var navigateur = editeur();
        var formats = Map.of(
                "image/jpeg", FabriqueImages.jpeg(PETITE),
                "image/png", FabriqueImages.png(PETITE),
                "image/webp", FabriqueImages.webp(PETITE));
        for (var format : formats.entrySet()) {
            var reponse = envoyer(navigateur, format.getValue(), "photo", format.getKey(), "ACTION");

            assertStatut(reponse, HttpStatus.CREATED);
            var id = idDe(reponse);
            assertThat(reponse.entete("Location")).endsWith("/api/admin/medias/" + id);
            assertThat(reponse.corps())
                    .contains("\"emplacement\":\"ACTION\"")
                    .contains("\"ratio\":\"3:2\"")
                    .contains("\"revision\":1")
                    .contains("\"format\":\"webp\"")
                    .contains("\"format\":\"jpg\"")
                    .contains("\"descriptionFrManquante\":true");
        }
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(3);
    }

    @Test
    void leTypeAnnonceParLeNavigateurEtLExtensionSontIgnores() {
        var reponse = envoyer(editeur(), FabriqueImages.jpeg(PETITE), "reçu.txt", "text/plain", "ACTION");

        assertStatut(reponse, HttpStatus.CREATED);
        assertThat(reponse.corps()).contains("\"typeMime\":\"image/jpeg\"").contains("\"nomOrigine\":\"reçu.txt\"");
    }

    @Test
    void unFichierTropGrosOuQuiNEstPasUneImageEstRefuse() {
        var navigateur = editeur();

        var gros = envoyer(navigateur, new byte[16 * 1024 * 1024], "gros.jpg", "image/jpeg", "ACTION");
        assertStatut(gros, HttpStatus.CONTENT_TOO_LARGE);
        assertThat(gros.corps()).contains("Le fichier dépasse 15 Mo").doesNotContain("2 Mo");

        var texte = envoyer(navigateur, "du texte".getBytes(), "note.jpg", "image/jpeg", "ACTION");
        assertStatut(texte, HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        assertThat(texte.corps()).contains("Ce fichier n'est pas une image acceptée (JPEG, PNG, WebP).");

        assertThat(fichiersStockes()).isEmpty();
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isZero();
    }

    @Test
    void unFauxJpegEstRefuseParSesOctetsMagiques() {
        var reponse = envoyer(editeur(), FabriqueImages.fauxJpeg(), "photo.jpg", "image/jpeg", "ACTION");

        assertStatut(reponse, HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        assertThat(fichiersStockes()).isEmpty();
    }

    @Test
    void unHeicEstRefuseAvecUnMessageExplicite() {
        var reponse = envoyer(editeur(), FabriqueImages.enTeteHeic(), "IMG_0001.HEIC", "image/heic", "ACTION");

        assertStatut(reponse, HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        assertThat(reponse.corps()).contains("Les photos HEIC doivent être converties en JPEG avant l'envoi.");
    }

    @Test
    void uneImageAuxTresNombreusPixelsEstRefusee() {
        var reponse =
                envoyer(editeur(), FabriqueImages.pngDeclarant(10_000, 5_000), "bombe.png", "image/png", "ACTION");

        assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(reponse.corps()).contains("40 millions de pixels");
    }

    @Test
    void lOriginalEstConserveEnPriveEtJamaisExpose() {
        var navigateur = editeur();
        var reponse =
                envoyer(navigateur, FabriqueImages.jpegAvecExif(PETITE, 1, true), "photo.jpg", "image/jpeg", "ACTION");
        assertStatut(reponse, HttpStatus.CREATED);
        var id = idDe(reponse);

        var cles = fichiersStockes();
        assertThat(cles).anyMatch(c -> c.startsWith("prive/") && c.endsWith(id + ".jpg"));
        assertThat(compter(cles, "prive/")).as("original + aperçu complet").isEqualTo(2);
        // Aucune réponse de l'API ne mentionne l'original.
        assertThat(reponse.corps()).doesNotContain("prive");
        assertThat(navigateur.get("/api/admin/medias/" + id).corps()).doesNotContain("prive");
        // L'original est lui aussi débarrassé de ses métadonnées (FR-017).
        var original =
                cles.stream().filter(c -> c.startsWith("prive/")).findFirst().orElseThrow();
        assertThat(FabriqueImages.metadonnees(contenu(original))).isEmpty();
        // La base ne garde la clé privée que dans cle_original, jamais dans les versions publiques.
        assertThat(jdbc.queryForObject("select variantes::text from media", String.class))
                .doesNotContain("prive");
    }

    @Test
    void aucunFichierPublicNePorteDeGps() {
        var reponse =
                envoyer(editeur(), FabriqueImages.jpegAvecExif(PETITE, 6, true), "photo.jpg", "image/jpeg", "ACTION");
        assertStatut(reponse, HttpStatus.CREATED);

        for (var cle : fichiersStockes()) {
            assertThat(FabriqueImages.contientGps(contenu(cle))).as(cle).isFalse();
        }
    }

    @Test
    void plusDeVingtEnvoisParMinuteSontRefuses() {
        var navigateur = editeur();
        var minuscule = FabriqueImages.jpeg(FabriqueImages.photoRealiste(64, 64));
        for (int i = 0; i < 20; i++) {
            assertStatut(envoyerPhoto(navigateur, minuscule, "PORTRAIT"), HttpStatus.CREATED);
        }

        var vingtEtUnieme = envoyerPhoto(navigateur, minuscule, "PORTRAIT");

        assertStatut(vingtEtUnieme, HttpStatus.TOO_MANY_REQUESTS);
        assertThat(vingtEtUnieme.entete("Retry-After")).isNotNull();
        // Un autre utilisateur n'est pas concerné.
        assertStatut(envoyerPhoto(editeur(), minuscule, "PORTRAIT"), HttpStatus.CREATED);
    }

    @Test
    void toutesLesRoutesDEnvoiRepondent401SansSession() {
        var anonyme = navigateur();

        assertThat(envoyerPhoto(anonyme, FabriqueImages.jpeg(PETITE), "ACTION").statut())
                .isEqualTo(401);
        assertThat(anonyme.get("/api/admin/medias/" + java.util.UUID.randomUUID())
                        .statut())
                .isEqualTo(401);
        assertThat(fichiersStockes()).isEmpty();
    }

    @Test
    void lEnvoiEstInscritAuJournal() {
        var session = sessionOuverte("EDITEUR");
        var reponse = envoyer(
                session.navigateur(), FabriqueImages.jpeg(PETITE), "../../etc/photo\u0007.jpg", "image/jpeg", "ACTION");
        assertStatut(reponse, HttpStatus.CREATED);

        assertThat(actionsDuJournal()).contains("media.envoye");
        var libelle = libellesDuJournal("media.envoye").get(0);
        assertThat(libelle).isEqualTo("photo.jpg (ACTION)"); // nom assaini, sans chemin ni caractère de contrôle
        assertThat(libelle).doesNotContain("prive").doesNotContain(MEDIAS.toString());
        assertThat(jdbc.queryForObject(
                        "select utilisateur_id from journal where action = 'media.envoye'", java.util.UUID.class))
                .isEqualTo(session.id());
    }

    @Test
    void deuxEnvoisDuMemeFichierDonnentDeuxMedias() {
        var navigateur = editeur();
        var octets = FabriqueImages.jpeg(PETITE);

        var premier = idDe(envoyerPhoto(navigateur, octets, "ACTION"));
        var second = idDe(envoyerPhoto(navigateur, octets, "ACTION"));

        assertThat(premier).isNotEqualTo(second);
        var cles = fichiersStockes();
        assertThat(compter(cles, premier.toString()))
                .isEqualTo(compter(cles, second.toString()))
                .isGreaterThan(1);
    }

    @Test
    void unEditeurNePeutPasEnvoyerLeLogoDuClubMaisUnAdministrateurSi() {
        var refus = envoyerPhoto(editeur(), FabriqueImages.jpeg(PETITE), "LOGO_CLUB");
        assertStatut(refus, HttpStatus.FORBIDDEN);
        assertThat(refus.corps()).contains("Accès réservé aux administrateurs.");
        assertThat(fichiersStockes()).isEmpty();

        var accepte = envoyerPhoto(sessionOuverte("ADMIN").navigateur(), FabriqueImages.jpeg(PETITE), "LOGO_CLUB");
        assertStatut(accepte, HttpStatus.CREATED);
    }

    @Test
    void unEmplacementInconnuEstRefuse() {
        var reponse = envoyerPhoto(editeur(), FabriqueImages.jpeg(PETITE), "N_IMPORTE_QUOI");

        assertThat(reponse.statut()).isEqualTo(400);
        assertThat(fichiersStockes()).isEmpty();
    }

    @Test
    void unMediaInconnuRepond404() {
        var reponse = editeur().get("/api/admin/medias/" + java.util.UUID.randomUUID());

        assertStatut(reponse, HttpStatus.NOT_FOUND);
    }

    @Test
    void lApercuDuSelecteurEstLaPlusGrandeVersionJpegJusqua960() {
        // 900 × 600 : la zone fait 900 px, donc seule la version de 480 px existe (jamais d'agrandissement).
        var reponse = envoyerPhoto(editeur(), FabriqueImages.jpeg(PETITE), "ACTION");

        assertThat(reponse.corps()).containsPattern("\"apercu\":\"/media/\\d{4}/\\d{2}/[0-9a-f-]{36}-r1-480\\.jpg\"");
    }

    @Test
    void lApercuCompletMontreLaPhotoEntiereEtResteReserveAuxUtilisateursConnectes() throws Exception {
        var navigateur = editeur();
        // 4:3, donc plus haute que le 3:2 de l'emplacement : l'aperçu complet garde tout, le recadrage par défaut non.
        var reponse = envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(1600, 1200)), "ACTION");
        var id = idDe(reponse);
        assertThat(reponse.corps()).contains("\"apercuComplet\":\"/api/admin/medias/" + id + "/apercu\"");

        var apercu = navigateur.getOctets("/api/admin/medias/" + id + "/apercu");

        assertThat(apercu.statut()).isEqualTo(200);
        var image = javax.imageio.ImageIO.read(new java.io.ByteArrayInputStream(apercu.octets()));
        assertThat(image.getWidth()).isEqualTo(960);
        assertThat(image.getHeight()).isEqualTo(720); // 4:3 : la photo entière, pas la zone 3:2
        assertThat(apercu.entete("Cache-Control")).contains("private");
        assertThat(navigateur.get("/api/admin/medias/" + id).corps()).doesNotContain("-apercu.jpg");
        assertThat(navigateur().get("/api/admin/medias/" + id + "/apercu").statut())
                .isEqualTo(401);
    }

    @Test
    void unEditeurNePeutNiModifierNiSupprimerLeLogoDuClub() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var logo = envoyerPhoto(admin, FabriqueImages.jpeg(PETITE), "LOGO_CLUB");
        var id = idDe(logo);
        var editeur = editeur();

        var modification = editeur.patch(
                "/api/admin/medias/" + id, "{\"version\":" + versionDe(logo) + ",\"altFr\":\"Détourné\"}");
        var suppression = editeur.appeler("DELETE", "/api/admin/medias/" + id, "");

        assertStatut(modification, HttpStatus.FORBIDDEN);
        assertStatut(suppression, HttpStatus.FORBIDDEN);
        assertThat(jdbc.queryForObject("select alt_fr from media", String.class))
                .isNull();
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(1);
        // L'administrateur, lui, le peut.
        assertStatut(
                admin.patch("/api/admin/medias/" + id, "{\"version\":" + versionDe(logo) + ",\"altFr\":\"Logo\"}"),
                HttpStatus.OK);
        assertStatut(admin.appeler("DELETE", "/api/admin/medias/" + id, ""), HttpStatus.NO_CONTENT);
    }

    @Test
    void lesCaracteresBidirectionnelsDuNomSontRetires() {
        var navigateur = editeur();

        var reponse = envoyer(
                navigateur, FabriqueImages.jpeg(PETITE), "photo\u202Egpj.exe\u2066\u2029.jpg", "image/jpeg", "ACTION");

        assertStatut(reponse, HttpStatus.CREATED);
        assertThat(reponse.corps()).contains("\"nomOrigine\":\"photogpj.exe.jpg\"");
        assertThat(libellesDuJournal("media.envoye").get(0)).isEqualTo("photogpj.exe.jpg (ACTION)");
    }

    @Test
    void plusDeVingtRecadragesParMinuteSontRefuses() {
        var navigateur = editeur();
        var cree = envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(600, 400)), "ACTION");
        var id = idDe(cree);
        int version = versionDe(cree);
        // 1 envoi + 19 recadrages = 20 opérations de la minute ; le recadrage suivant est refusé.
        for (int i = 0; i < 19; i++) {
            var zone = "{\"version\":%d,\"recadrage\":{\"x\":%d,\"y\":0,\"l\":300,\"h\":200}}".formatted(version, i);
            var reponse = navigateur.patch("/api/admin/medias/" + id, zone);
            assertStatut(reponse, HttpStatus.OK);
            version = versionDe(reponse);
        }

        var trop = navigateur.patch(
                "/api/admin/medias/" + id,
                "{\"version\":%d,\"recadrage\":{\"x\":50,\"y\":50,\"l\":300,\"h\":200}}".formatted(version));

        assertStatut(trop, HttpStatus.TOO_MANY_REQUESTS);
        assertThat(trop.entete("Retry-After")).isNotNull();
    }
}
