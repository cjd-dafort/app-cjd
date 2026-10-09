package mr.cjd.site.medias.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;
import javax.imageio.ImageIO;
import mr.cjd.site.medias.FabriqueImages;
import mr.cjd.site.medias.domaine.Emplacement;
import mr.cjd.site.medias.domaine.Recadrage;
import mr.cjd.site.medias.domaine.TypeFichier;
import org.junit.jupiter.api.Test;

/** Redressement, métadonnées, versions : le cœur du traitement d'une photo (R-05, R-09, SC-002, SC-004). */
class TraitementImageTests {

    private final TraitementImage traitement = new TraitementImage(75, 78, 95);

    private static BufferedImage lire(byte[] octets) throws IOException {
        return ImageIO.read(new ByteArrayInputStream(octets));
    }

    /** Teinte dominante d'un coin : « rouge », « bleu » ou « blanc ». */
    private static String couleur(BufferedImage image, int x, int y) {
        var c = new Color(image.getRGB(x, y));
        if (c.getRed() > 180 && c.getGreen() < 100 && c.getBlue() < 100) {
            return "rouge";
        }
        if (c.getBlue() > 180 && c.getRed() < 100 && c.getGreen() < 100) {
            return "bleu";
        }
        return "blanc";
    }

    // ------------------------------------------------------------------ orientation (US1-4, SC-004)

    @Test
    void unePhotoPortraitAvecOrientationExifEstRedressee() throws Exception {
        for (int orientation = 1; orientation <= 8; orientation++) {
            var source = FabriqueImages.jpegAvecExif(FabriqueImages.avecRepere(400, 200), orientation, false);

            var traitee = traitement.traiter(source, TypeFichier.JPEG, Emplacement.ACTION);

            boolean echange = orientation >= 5;
            assertThat(traitee.largeur())
                    .as("largeur, orientation " + orientation)
                    .isEqualTo(echange ? 200 : 400);
            assertThat(traitee.hauteur())
                    .as("hauteur, orientation " + orientation)
                    .isEqualTo(echange ? 400 : 200);
            var original = lire(traitee.original());
            assertThat(original.getWidth()).isEqualTo(traitee.largeur());
        }
    }

    @Test
    void lesCoinsSontDansLeBonSensApresRedressement() throws Exception {
        // Image mémorisée : repère rouge en haut à gauche, bleu en haut à droite.
        var attendus = java.util.Map.of(
                1, new String[] {"rouge", "bleu", "blanc", "blanc"}, // HG, HD, BG, BD
                3, new String[] {"blanc", "blanc", "bleu", "rouge"}, // pivotée de 180°
                6, new String[] {"blanc", "rouge", "blanc", "bleu"}, // quart de tour horaire
                8, new String[] {"bleu", "blanc", "rouge", "blanc"}); // quart de tour antihoraire
        for (var cas : attendus.entrySet()) {
            var source = FabriqueImages.jpegAvecExif(FabriqueImages.avecRepere(400, 200), cas.getKey(), false);
            var original = lire(traitement
                    .traiter(source, TypeFichier.JPEG, Emplacement.ACTION)
                    .original());
            int l = original.getWidth();
            int h = original.getHeight();
            var coins = new String[] {
                couleur(original, 10, 10),
                couleur(original, l - 11, 10),
                couleur(original, 10, h - 11),
                couleur(original, l - 11, h - 11)
            };
            assertThat(coins).as("orientation " + cas.getKey()).containsExactly(cas.getValue());
        }
    }

    // ------------------------------------------------------------------ métadonnées (US1-5, SC-002)

    @Test
    void aucunFichierStockeNeContientDeCoordonneesGps() {
        var image = FabriqueImages.photoRealiste(1200, 800);
        var entrees = List.of(
                new Object[] {TypeFichier.JPEG, FabriqueImages.jpegAvecExif(image, 6, true)},
                new Object[] {TypeFichier.PNG, FabriqueImages.pngAvecExif(image, true)},
                new Object[] {TypeFichier.WEBP, FabriqueImages.webpAvecExif(image, true)});
        for (var entree : entrees) {
            var type = (TypeFichier) entree[0];
            var source = (byte[]) entree[1];
            assertThat(FabriqueImages.contientGps(source))
                    .as("l'entrée " + type + " porte bien du GPS")
                    .isTrue();

            var traitee = traitement.traiter(source, type, Emplacement.ACTION);

            assertThat(FabriqueImages.metadonnees(traitee.original()))
                    .as("original " + type)
                    .isEmpty();
            assertThat(FabriqueImages.contientGps(traitee.original())).isFalse();
            for (var variante : traitee.variantes()) {
                assertThat(FabriqueImages.metadonnees(variante.octets()))
                        .as("version " + variante.largeur() + " " + variante.format() + " de " + type)
                        .isEmpty();
            }
        }
    }

    // ------------------------------------------------------------------ versions (FR-003, R-09)

    private static List<Integer> largeurs(TraitementImage.Traitee traitee, String format) {
        return traitee.variantes().stream()
                .filter(v -> v.format().equals(format))
                .map(TraitementImage.VarianteGeneree::largeur)
                .toList();
    }

    @Test
    void lesVersionsNExcedentJamaisLaLargeurDeLaZoneRecadree() {
        // 4000 × 3000 en 3:2 : zone 4000 × 2667 → les trois largeurs, dans les deux formats.
        var grande = traitement.traiter(
                FabriqueImages.jpeg(FabriqueImages.photoRealiste(4000, 3000)), TypeFichier.JPEG, Emplacement.ACTION);
        assertThat(largeurs(grande, "webp")).containsExactly(480, 960, 1600);
        assertThat(largeurs(grande, "jpg")).containsExactly(480, 960, 1600);

        // 1200 × 800 : zone 1200 de large → 480 et 960 seulement (jamais 1600).
        var moyenne = traitement.traiter(
                FabriqueImages.jpeg(FabriqueImages.photoRealiste(1200, 800)), TypeFichier.JPEG, Emplacement.ACTION);
        assertThat(largeurs(moyenne, "webp")).containsExactly(480, 960);

        // Zone carrée de 800 (portrait sur 1200 × 800) → 480 seulement.
        var carree = traitement.traiter(
                FabriqueImages.jpeg(FabriqueImages.photoRealiste(1200, 800)), TypeFichier.JPEG, Emplacement.PORTRAIT);
        assertThat(largeurs(carree, "jpg")).containsExactly(480);

        // Image plus étroite que 480 px : une seule version, à sa largeur.
        var petite = traitement.traiter(
                FabriqueImages.jpeg(FabriqueImages.photoRealiste(300, 200)), TypeFichier.JPEG, Emplacement.ACTION);
        assertThat(largeurs(petite, "webp")).containsExactly(300);
        assertThat(largeurs(petite, "jpg")).containsExactly(300);
    }

    @Test
    void sansRecadrageLaZoneEstCentreeAuRatioDeLEmplacement() throws Exception {
        var traitee = traitement.traiter(
                FabriqueImages.jpeg(FabriqueImages.photoRealiste(1200, 1200)), TypeFichier.JPEG, Emplacement.ACTION);
        for (var v : traitee.variantes()) {
            assertThat((double) v.largeur() / v.hauteur())
                    .as(v.format() + v.largeur())
                    .isBetween(1.49, 1.51);
            var relue = lire(v.octets());
            assertThat(relue.getWidth()).isEqualTo(v.largeur());
            assertThat(relue.getHeight()).isEqualTo(v.hauteur());
        }
        // L'original garde l'image entière (le recadrage n'est jamais appliqué à l'original).
        assertThat(traitee.largeur()).isEqualTo(1200);
        assertThat(traitee.hauteur()).isEqualTo(1200);
    }

    @Test
    void lOriginalEstUnJpegSansTransparenceEtUnPngAvecTransparence() throws Exception {
        var opaque = traitement.traiter(
                FabriqueImages.png(FabriqueImages.photoRealiste(500, 500)), TypeFichier.PNG, Emplacement.PORTRAIT);
        assertThat(opaque.extensionOriginal()).isEqualTo("jpg");
        assertThat(opaque.original()).startsWith((byte) 0xFF, (byte) 0xD8, (byte) 0xFF);

        var transparente = new BufferedImage(500, 500, BufferedImage.TYPE_INT_ARGB);
        var g = transparente.createGraphics();
        g.setColor(new Color(10, 42, 94, 128));
        g.fillOval(50, 50, 400, 400);
        g.dispose();
        var avecAlpha =
                traitement.traiter(FabriqueImages.png(transparente), TypeFichier.PNG, Emplacement.LOGO_PARTENAIRE);
        assertThat(avecAlpha.extensionOriginal()).isEqualTo("png");
        assertThat(avecAlpha.original()).startsWith((byte) 0x89, (byte) 'P', (byte) 'N', (byte) 'G');
        // Les versions JPEG n'ont pas de transparence : le coin transparent devient blanc.
        var jpeg = avecAlpha.variantes().stream()
                .filter(v -> v.format().equals("jpg"))
                .findFirst()
                .orElseThrow();
        assertThat(couleur(lire(jpeg.octets()), 2, 2)).isEqualTo("blanc");
    }

    @Test
    void regenererUtiliseLOriginalEtLaZoneDemandee() throws Exception {
        var traitee = traitement.traiter(
                FabriqueImages.jpeg(FabriqueImages.photoRealiste(2000, 1500)), TypeFichier.JPEG, Emplacement.ACTION);

        var versions = traitement.regenerer(traitee.original(), new Recadrage(100, 50, 1500, 1000));

        assertThat(versions).isNotEmpty();
        for (var v : versions) {
            assertThat((double) v.largeur() / v.hauteur()).isBetween(1.49, 1.51);
        }
        // Zone de 1500 px de large : 480 et 960 (1600 dépasserait la zone).
        assertThat(versions.stream()
                        .map(TraitementImage.VarianteGeneree::largeur)
                        .distinct()
                        .toList())
                .containsExactly(480, 960);
    }

    @Test
    void unManqueDeMemoireDevientUn503EtLePermisEstRendu() {
        assertThatThrownBy(() -> traitement.exclusif(() -> {
                    throw new OutOfMemoryError("test");
                }))
                .isInstanceOfSatisfying(mr.cjd.site.commun.ErreurApi.class, e -> {
                    assertThat(e.statut().value()).isEqualTo(503);
                    assertThat(e.getMessage()).contains("trop chargé");
                });

        // Le permis a été rendu : un travail suivant passe, et un travail imbriqué du même fil ne se bloque pas.
        assertThat(traitement.exclusif(() -> traitement.exclusif(() -> "ok"))).isEqualTo("ok");
    }

    /** Teinte des quatre coins (haut-gauche, haut-droit, bas-gauche, bas-droit) d'une image redressée. */
    private static java.util.List<String> coins(byte[] octets) throws IOException {
        var image = lire(octets);
        int l = image.getWidth();
        int h = image.getHeight();
        return java.util.List.of(
                couleur(image, 10, 10),
                couleur(image, l - 11, 10),
                couleur(image, 10, h - 11),
                couleur(image, l - 11, h - 11));
    }

    @Test
    void lesPngEtLesWebpAvecOrientationExifSontRedressesCommeLesJpeg() throws Exception {
        for (int orientation = 1; orientation <= 8; orientation++) {
            var source = FabriqueImages.avecRepere(400, 200);
            var reference = traitement.traiter(
                    FabriqueImages.jpegAvecExif(source, orientation, false), TypeFichier.JPEG, Emplacement.ACTION);
            var png = traitement.traiter(
                    FabriqueImages.pngAvecExif(source, orientation, false), TypeFichier.PNG, Emplacement.ACTION);
            var webp = traitement.traiter(
                    FabriqueImages.webpAvecExif(source, orientation, false), TypeFichier.WEBP, Emplacement.ACTION);

            boolean echange = orientation >= 5;
            for (var traitee : java.util.List.of(png, webp)) {
                assertThat(traitee.largeur())
                        .as("largeur, orientation " + orientation)
                        .isEqualTo(echange ? 200 : 400);
                assertThat(traitee.hauteur())
                        .as("hauteur, orientation " + orientation)
                        .isEqualTo(echange ? 400 : 200);
                assertThat(coins(traitee.original()))
                        .as("coins, orientation " + orientation)
                        .isEqualTo(coins(reference.original()));
            }
        }
    }

    @Test
    void uneOrientationIllisibleOuAbsenteLaisseLImageTelleQuelle() {
        var source = FabriqueImages.avecRepere(400, 200);
        var sansExif = traitement.traiter(FabriqueImages.png(source), TypeFichier.PNG, Emplacement.ACTION);
        assertThat(sansExif.largeur()).isEqualTo(400);

        // Données d'orientation tronquées ou mensongères : ignorées (orientation normale), jamais une erreur.
        var png = FabriqueImages.pngAvecExif(source, 6, false);
        int debut = new String(png, java.nio.charset.StandardCharsets.ISO_8859_1).indexOf("eXIf");
        assertThat(OrientationExif.lire(png, TypeFichier.PNG)).isEqualTo(6);
        assertThat(OrientationExif.lire(java.util.Arrays.copyOf(png, debut + 10), TypeFichier.PNG))
                .as("bloc eXIf coupé")
                .isEqualTo(1);
        var tiffMensonger = java.nio.ByteBuffer.allocate(8 + 12 + 8 + 4);
        tiffMensonger.put(new byte[] {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A});
        tiffMensonger
                .putInt(8)
                .put("eXIf".getBytes())
                .put(new byte[] {'M', 'M', 0, 42})
                .putInt(0x7FFFFFF0)
                .putInt(0);
        assertThat(OrientationExif.lire(tiffMensonger.array(), TypeFichier.PNG))
                .as("décalage de l'IFD hors limites")
                .isEqualTo(1);
        assertThat(OrientationExif.lire(new byte[] {1, 2, 3}, TypeFichier.WEBP)).isEqualTo(1);
    }
}
