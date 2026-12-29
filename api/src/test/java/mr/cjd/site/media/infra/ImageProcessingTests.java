package mr.cjd.site.media.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;
import javax.imageio.ImageIO;
import mr.cjd.site.media.ImageFactory;
import mr.cjd.site.media.domain.Crop;
import mr.cjd.site.media.domain.FileType;
import mr.cjd.site.media.domain.Slot;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Redressement, métadonnées, versions : le cœur du traitement d'une photo (R-05, R-09, SC-002, SC-004). */
class ImageProcessingTests {

    private final ImageProcessing processing = new ImageProcessing(75, 78, 95);

    private static BufferedImage read(byte[] bytes) throws IOException {
        return ImageIO.read(new ByteArrayInputStream(bytes));
    }

    /** Teinte dominante d'un coin : « rouge », « bleu » ou « blanc ». */
    private static String color(BufferedImage image, int x, int y) {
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
    void portraitPhotoWithExifOrientationIsStraightened() throws Exception {
        for (int orientation = 1; orientation <= 8; orientation++) {
            var source = ImageFactory.jpegWithExif(ImageFactory.withPlaceholder(400, 200), orientation, false);

            var processed = processing.process(source, FileType.JPEG, Slot.ACTION);

            boolean exchange = orientation >= 5;
            assertThat(processed.width())
                    .as("largeur, orientation " + orientation)
                    .isEqualTo(exchange ? 200 : 400);
            assertThat(processed.height())
                    .as("hauteur, orientation " + orientation)
                    .isEqualTo(exchange ? 400 : 200);
            var original = read(processed.original());
            assertThat(original.getWidth()).isEqualTo(processed.width());
        }
    }

    @Test
    void cornersAreRightWayAfterStraightening() throws Exception {
        // Image mémorisée : repère rouge en haut à gauche, bleu en haut à droite.
        var expected = java.util.Map.of(
                1, new String[] {"rouge", "bleu", "blanc", "blanc"}, // HG, HD, BG, BD
                3, new String[] {"blanc", "blanc", "bleu", "rouge"}, // pivotée de 180°
                6, new String[] {"blanc", "rouge", "blanc", "bleu"}, // quart de tour horaire
                8, new String[] {"bleu", "blanc", "rouge", "blanc"}); // quart de tour antihoraire
        for (var caseValue : expected.entrySet()) {
            var source = ImageFactory.jpegWithExif(ImageFactory.withPlaceholder(400, 200), caseValue.getKey(), false);
            var original =
                    read(processing.process(source, FileType.JPEG, Slot.ACTION).original());
            int l = original.getWidth();
            int h = original.getHeight();
            var corners = new String[] {
                color(original, 10, 10),
                color(original, l - 11, 10),
                color(original, 10, h - 11),
                color(original, l - 11, h - 11)
            };
            assertThat(corners).as("orientation " + caseValue.getKey()).containsExactly(caseValue.getValue());
        }
    }

    // ------------------------------------------------------------------ métadonnées (US1-5, SC-002)

    @Test
    void noStoredFileContainsGpsCoordinates() {
        var image = ImageFactory.realisticPhoto(1200, 800);
        var entries = List.of(
                new Object[] {FileType.JPEG, ImageFactory.jpegWithExif(image, 6, true)},
                new Object[] {FileType.PNG, ImageFactory.pngWithExif(image, true)},
                new Object[] {FileType.WEBP, ImageFactory.webpWithExif(image, true)});
        for (var entry : entries) {
            var type = (FileType) entry[0];
            var source = (byte[]) entry[1];
            assertThat(ImageFactory.containsGps(source))
                    .as("l'entrée " + type + " porte bien du GPS")
                    .isTrue();

            var processed = processing.process(source, type, Slot.ACTION);

            assertThat(ImageFactory.metadata(processed.original()))
                    .as("original " + type)
                    .isEmpty();
            assertThat(ImageFactory.containsGps(processed.original())).isFalse();
            for (var variant : processed.variants()) {
                assertThat(ImageFactory.metadata(variant.bytes()))
                        .as("version " + variant.width() + " " + variant.format() + " de " + type)
                        .isEmpty();
            }
        }
    }

    // ------------------------------------------------------------------ versions (FR-003, R-09)

    private static List<Integer> widths(ImageProcessing.Processed processed, String format) {
        return processed.variants().stream()
                .filter(v -> v.format().equals(format))
                .map(ImageProcessing.GeneratedVariant::width)
                .toList();
    }

    @Test
    void versionsNeverExceedWidthOfCroppedArea() {
        // 4000 × 3000 en 3:2 : zone 4000 × 2667 → les trois largeurs, dans les deux formats.
        var large = processing.process(
                ImageFactory.jpeg(ImageFactory.realisticPhoto(4000, 3000)), FileType.JPEG, Slot.ACTION);
        assertThat(widths(large, "webp")).containsExactly(480, 960, 1600);
        assertThat(widths(large, "jpg")).containsExactly(480, 960, 1600);

        // 1200 × 800 : zone 1200 de large → 480 et 960 seulement (jamais 1600).
        var average = processing.process(
                ImageFactory.jpeg(ImageFactory.realisticPhoto(1200, 800)), FileType.JPEG, Slot.ACTION);
        assertThat(widths(average, "webp")).containsExactly(480, 960);

        // Zone carrée de 800 (portrait sur 1200 × 800) → 480 seulement.
        var square = processing.process(
                ImageFactory.jpeg(ImageFactory.realisticPhoto(1200, 800)), FileType.JPEG, Slot.PORTRAIT);
        assertThat(widths(square, "jpg")).containsExactly(480);

        // Image plus étroite que 480 px : une seule version, à sa largeur.
        var small = processing.process(
                ImageFactory.jpeg(ImageFactory.realisticPhoto(300, 200)), FileType.JPEG, Slot.ACTION);
        assertThat(widths(small, "webp")).containsExactly(300);
        assertThat(widths(small, "jpg")).containsExactly(300);
    }

    @Test
    void withoutCropAreaIsCenteredAtSlotRatio() throws Exception {
        var processed = processing.process(
                ImageFactory.jpeg(ImageFactory.realisticPhoto(1200, 1200)), FileType.JPEG, Slot.ACTION);
        for (var v : processed.variants()) {
            assertThat((double) v.width() / v.height())
                    .as(v.format() + v.width())
                    .isBetween(1.70, 1.73);
            var reread = read(v.bytes());
            assertThat(reread.getWidth()).isEqualTo(v.width());
            assertThat(reread.getHeight()).isEqualTo(v.height());
        }
        // L'original garde l'image entière (le recadrage n'est jamais appliqué à l'original).
        assertThat(processed.width()).isEqualTo(1200);
        assertThat(processed.height()).isEqualTo(1200);
    }

    @Test
    void originalIsJpegWithoutTransparencyAndPngWithTransparency() throws Exception {
        var opaque = processing.process(
                ImageFactory.png(ImageFactory.realisticPhoto(500, 500)), FileType.PNG, Slot.PORTRAIT);
        assertThat(opaque.extensionOriginal()).isEqualTo("jpg");
        assertThat(opaque.original()).startsWith((byte) 0xFF, (byte) 0xD8, (byte) 0xFF);

        var transparent = new BufferedImage(500, 500, BufferedImage.TYPE_INT_ARGB);
        var g = transparent.createGraphics();
        g.setColor(new Color(10, 42, 94, 128));
        g.fillOval(50, 50, 400, 400);
        g.dispose();
        var withAlpha = processing.process(ImageFactory.png(transparent), FileType.PNG, Slot.PARTNER_LOGO);
        assertThat(withAlpha.extensionOriginal()).isEqualTo("png");
        assertThat(withAlpha.original()).startsWith((byte) 0x89, (byte) 'P', (byte) 'N', (byte) 'G');
        // Les versions JPEG n'ont pas de transparence : le coin transparent devient blanc.
        var jpeg = withAlpha.variants().stream()
                .filter(v -> v.format().equals("jpg"))
                .findFirst()
                .orElseThrow();
        assertThat(color(read(jpeg.bytes()), 2, 2)).isEqualTo("blanc");
    }

    @Test
    void regenerateUsesOriginalAndRequestedArea() throws Exception {
        var processed = processing.process(
                ImageFactory.jpeg(ImageFactory.realisticPhoto(2000, 1500)), FileType.JPEG, Slot.ACTION);

        var versions = processing.regenerate(processed.original(), new Crop(100, 50, 1500, 875), Slot.ACTION);

        assertThat(versions).isNotEmpty();
        for (var v : versions) {
            assertThat((double) v.width() / v.height()).isBetween(1.70, 1.73);
        }
        // Zone de 1500 px de large : 480 et 960 (1600 dépasserait la zone).
        assertThat(versions.stream()
                        .map(ImageProcessing.GeneratedVariant::width)
                        .distinct()
                        .toList())
                .containsExactly(480, 960);
    }

    @Test
    @org.junit.jupiter.api.DisplayName(
            "SPEC 003.1 : une action a des versions 16:9, une actualité ou une accroche n'en a pas")
    void actionGetsWideVersionsOthersDoNot() {
        var source = ImageFactory.jpeg(ImageFactory.realisticPhoto(2000, 1500));

        var action = processing.process(source, FileType.JPEG, Slot.ACTION);
        var hero = processing.process(source, FileType.JPEG, Slot.HERO);
        var news = processing.process(source, FileType.JPEG, Slot.NEWS);

        assertThat(action.featuredVariants()).isNotEmpty();
        for (var v : action.featuredVariants()) {
            assertThat(Math.abs(v.height() - v.width() * 9.0 / 16)).isLessThanOrEqualTo(1.0);
        }
        for (var v : hero.variants()) {
            assertThat(Math.abs(v.height() - v.width() * 20.0 / 27))
                    .as("accroche 27:20")
                    .isLessThanOrEqualTo(1.0);
        }
        assertThat(hero.featuredVariants()).isEmpty();
        assertThat(news.featuredVariants()).isEmpty();
    }

    @Test
    @org.junit.jupiter.api.DisplayName("SPEC 003.1 : regenerateAll refait les deux jeux selon leurs zones")
    void regenerateAllUsesBothAreas() {
        var processed = processing.process(
                ImageFactory.jpeg(ImageFactory.realisticPhoto(2000, 1500)), FileType.JPEG, Slot.ACTION);

        var both = processing.regenerateAll(
                processed.original(), new Crop(0, 0, 1500, 1000), new Crop(0, 0, 640, 360), Slot.ACTION);

        assertThat(both.variants().stream()
                        .map(ImageProcessing.GeneratedVariant::width)
                        .distinct())
                .containsExactly(480, 960);
        assertThat(both.featuredVariants().stream()
                        .map(ImageProcessing.GeneratedVariant::width)
                        .distinct())
                .containsExactly(480);
    }

    @Test
    @DisplayName("Revue sécurité 003.1 : sans cadrage choisi, la mise en avant reste dans la zone principale")
    void defaultFeaturedStaysInsideMainArea() {
        var processed = processing.process(
                ImageFactory.jpeg(ImageFactory.realisticPhoto(2000, 1500)), FileType.JPEG, Slot.ACTION);

        // Zone principale étroite (600 px) : le 16:9 par défaut ne peut pas être plus large, donc rien d'écarté n'en
        // sort.
        var both = processing.regenerateAll(processed.original(), new Crop(1400, 1100, 600, 400), null, Slot.ACTION);

        assertThat(both.featuredVariants()).isNotEmpty();
        assertThat(both.featuredVariants().stream().map(ImageProcessing.GeneratedVariant::width))
                .allMatch(w -> w <= 600);
    }

    @Test
    void outOfMemoryBecomes503AndPermitIsGivenBack() {
        assertThatThrownBy(() -> processing.exclusive(() -> {
                    throw new OutOfMemoryError("test");
                }))
                .isInstanceOfSatisfying(mr.cjd.site.common.ApiError.class, e -> {
                    assertThat(e.status().value()).isEqualTo(503);
                    assertThat(e.getMessage()).contains("trop chargé");
                });

        // Le permis a été rendu : un travail suivant passe, et un travail imbriqué du même fil ne se bloque pas.
        assertThat(processing.exclusive(() -> processing.exclusive(() -> "ok"))).isEqualTo("ok");
    }

    /** Teinte des quatre coins (haut-gauche, haut-droit, bas-gauche, bas-droit) d'une image redressée. */
    private static java.util.List<String> corners(byte[] bytes) throws IOException {
        var image = read(bytes);
        int l = image.getWidth();
        int h = image.getHeight();
        return java.util.List.of(
                color(image, 10, 10), color(image, l - 11, 10), color(image, 10, h - 11), color(image, l - 11, h - 11));
    }

    @Test
    void pngAndWebpWithExifOrientationAreStraightenedLikeJpeg() throws Exception {
        for (int orientation = 1; orientation <= 8; orientation++) {
            var source = ImageFactory.withPlaceholder(400, 200);
            var reference = processing.process(
                    ImageFactory.jpegWithExif(source, orientation, false), FileType.JPEG, Slot.ACTION);
            var png =
                    processing.process(ImageFactory.pngWithExif(source, orientation, false), FileType.PNG, Slot.ACTION);
            var webp = processing.process(
                    ImageFactory.webpWithExif(source, orientation, false), FileType.WEBP, Slot.ACTION);

            boolean exchange = orientation >= 5;
            for (var processed : java.util.List.of(png, webp)) {
                assertThat(processed.width())
                        .as("largeur, orientation " + orientation)
                        .isEqualTo(exchange ? 200 : 400);
                assertThat(processed.height())
                        .as("hauteur, orientation " + orientation)
                        .isEqualTo(exchange ? 400 : 200);
                assertThat(corners(processed.original()))
                        .as("coins, orientation " + orientation)
                        .isEqualTo(corners(reference.original()));
            }
        }
    }

    @Test
    void unreadableOrMissingOrientationLeavesImageAsIs() {
        var source = ImageFactory.withPlaceholder(400, 200);
        var withoutExif = processing.process(ImageFactory.png(source), FileType.PNG, Slot.ACTION);
        assertThat(withoutExif.width()).isEqualTo(400);

        // Données d'orientation tronquées ou mensongères : ignorées (orientation normale), jamais une erreur.
        var png = ImageFactory.pngWithExif(source, 6, false);
        int start = new String(png, java.nio.charset.StandardCharsets.ISO_8859_1).indexOf("eXIf");
        assertThat(OrientationExif.read(png, FileType.PNG)).isEqualTo(6);
        assertThat(OrientationExif.read(java.util.Arrays.copyOf(png, start + 10), FileType.PNG))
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
        assertThat(OrientationExif.read(tiffMensonger.array(), FileType.PNG))
                .as("décalage de l'IFD hors limites")
                .isEqualTo(1);
        assertThat(OrientationExif.read(new byte[] {1, 2, 3}, FileType.WEBP)).isEqualTo(1);
    }

    @Test
    void newsCoverAlsoGetsA1200x630ShareImage() {
        var processed = processing.process(
                ImageFactory.jpeg(ImageFactory.realisticPhoto(2400, 1600)), FileType.JPEG, Slot.NEWS);

        var share = processed.variants().stream()
                .filter(v -> v.format().equals("og"))
                .toList();
        assertThat(share).hasSize(1);
        assertThat(share.get(0).width()).isEqualTo(1200);
        assertThat(share.get(0).height()).isBetween(629, 631);
        assertThat(share.get(0).bytes()).hasSizeLessThan(300 * 1024); // WhatsApp ignore les images trop lourdes
    }

    @Test
    void smallNewsCoverGetsAShareImageNeverEnlarged() {
        var processed =
                processing.process(ImageFactory.jpeg(ImageFactory.realisticPhoto(900, 600)), FileType.JPEG, Slot.NEWS);

        var share = processed.variants().stream()
                .filter(v -> v.format().equals("og"))
                .findFirst()
                .orElseThrow();
        assertThat(share.width()).isEqualTo(900);
        assertThat((double) share.width() / share.height()).isBetween(1.89, 1.92);
    }

    @Test
    void otherSlotsGetNoShareImage() {
        var processed = processing.process(
                ImageFactory.jpeg(ImageFactory.realisticPhoto(2400, 1600)), FileType.JPEG, Slot.ACTION);

        assertThat(processed.variants()).noneMatch(v -> v.format().equals("og"));
    }
}
