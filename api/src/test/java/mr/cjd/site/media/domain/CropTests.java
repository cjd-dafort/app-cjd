package mr.cjd.site.media.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.common.ApiError;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class CropTests {

    @Test
    void areaInsideImageWithRightRatioIsValid() {
        assertThatCode(() -> new Crop(10, 20, 300, 175).validate(Slot.ACTION, 1000, 800))
                .doesNotThrowAnyException();
        assertThatCode(() -> new Crop(0, 0, 400, 400).validate(Slot.PORTRAIT, 400, 400))
                .doesNotThrowAnyException();
    }

    @Test
    void onePixelRoundingIsTolerated() {
        // 301 × 7/12 = 175,6 : 175 ou 176 passent, 178 non.
        assertThatCode(() -> new Crop(0, 0, 301, 176).validate(Slot.ACTION, 1000, 800))
                .doesNotThrowAnyException();
        assertThatCode(() -> new Crop(0, 0, 301, 175).validate(Slot.ACTION, 1000, 800))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> new Crop(0, 0, 301, 178).validate(Slot.ACTION, 1000, 800))
                .isInstanceOf(ApiError.class);
    }

    @Test
    void wrongRatioIsRejectedWithCropField() {
        assertThatThrownBy(() -> new Crop(0, 0, 300, 300).validate(Slot.ACTION, 1000, 800))
                .isInstanceOfSatisfying(ApiError.class, e -> {
                    assertThat(e.status().value()).isEqualTo(422);
                    assertThat(e.errors())
                            .extracting(ApiError.FieldError::field)
                            .containsExactly("crop");
                    assertThat(e.getMessage()).contains("12:7");
                });
        assertThatThrownBy(() -> new Crop(0, 0, 300, 200).validate(Slot.PORTRAIT, 1000, 800))
                .isInstanceOf(ApiError.class);
    }

    @Test
    void areaOutsideImageOrTooSmallIsRejected() {
        assertThatThrownBy(() -> new Crop(900, 0, 300, 175).validate(Slot.ACTION, 1000, 800))
                .isInstanceOf(ApiError.class);
        assertThatThrownBy(() -> new Crop(0, 700, 300, 175).validate(Slot.ACTION, 1000, 800))
                .isInstanceOf(ApiError.class);
        assertThatThrownBy(() -> new Crop(-1, 0, 300, 175).validate(Slot.ACTION, 1000, 800))
                .isInstanceOf(ApiError.class);
        assertThatThrownBy(() -> new Crop(0, 0, 31, 31).validate(Slot.PORTRAIT, 1000, 800))
                .isInstanceOf(ApiError.class);
    }

    @Test
    void centeringProducesLargestAreaWithRightRatio() {
        var landscape = Crop.center(Slot.ACTION, 4000, 2000); // plus large que 12:7
        assertThat(landscape).isEqualTo(new Crop(285, 0, 3429, 2000));
        var portrait = Crop.center(Slot.ACTION, 2000, 4000); // plus haut que 12:7
        assertThat(portrait).isEqualTo(new Crop(0, 1416, 2000, 1167));
        var square = Crop.center(Slot.PORTRAIT, 4000, 3000);
        assertThat(square).isEqualTo(new Crop(500, 0, 3000, 3000));
        // Le recadrage par défaut est toujours valide.
        for (var e : Slot.values()) {
            var zone = Crop.center(e, 4032, 3024);
            assertThatCode(() -> zone.validate(e, 4032, 3024)).doesNotThrowAnyException();
        }
    }

    @Test
    @DisplayName("SPEC 003.1 : un cadrage 16:9 se centre sur une photo en paysage comme en portrait")
    void wideCenteringOnLandscapeAndPortrait() {
        assertThat(Crop.center(Ratio.WIDE, 4000, 3000)).isEqualTo(new Crop(0, 375, 4000, 2250));
        assertThat(Crop.center(Ratio.WIDE, 3000, 4000)).isEqualTo(new Crop(0, 1156, 3000, 1688));
        assertThat(Crop.center(Slot.HERO, 1920, 1080)).isEqualTo(new Crop(231, 0, 1458, 1080));
    }

    @Test
    @DisplayName("SPEC 003.1 : le 16:9 tolère un pixel d'arrondi, pas deux")
    void wideRatioToleratesOnePixel() {
        assertThatCode(() -> new Crop(0, 0, 1600, 900).validate(Ratio.WIDE, "crop", 4000, 3000))
                .doesNotThrowAnyException();
        assertThatCode(() -> new Crop(0, 0, 1600, 901).validate(Ratio.WIDE, "crop", 4000, 3000))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> new Crop(0, 0, 1600, 902).validate(Ratio.WIDE, "crop", 4000, 3000))
                .isInstanceOf(ApiError.class);
        assertThatThrownBy(() -> new Crop(0, 0, 1500, 1000).validate(Ratio.WIDE, "crop", 4000, 3000))
                .isInstanceOfSatisfying(
                        ApiError.class, e -> assertThat(e.getMessage()).contains("16:9"));
    }

    @Test
    @DisplayName("SPEC 003.1 : l'erreur d'un cadrage de mise en avant porte le champ featuredCrop")
    void featuredErrorCarriesFeaturedCropField() {
        assertThatThrownBy(() -> new Crop(0, 0, 300, 200).validate(Ratio.WIDE, "featuredCrop", 1000, 800))
                .isInstanceOfSatisfying(
                        ApiError.class,
                        e -> assertThat(e.errors())
                                .extracting(ApiError.FieldError::field)
                                .containsExactly("featuredCrop"));
    }

    @Test
    @DisplayName("Revue sécurité 003.1 : une coordonnée énorme ne déborde pas et est refusée")
    void hugeCoordinateIsRejectedWithoutOverflow() {
        assertThatThrownBy(() ->
                        new Crop(Integer.MAX_VALUE - 10, 0, 48, 27).validate(Ratio.WIDE, "featuredCrop", 4000, 3000))
                .isInstanceOfSatisfying(
                        ApiError.class,
                        e -> assertThat(e.errors())
                                .extracting(ApiError.FieldError::message)
                                .containsExactly("La zone choisie sort de l'image."));
    }

    @Test
    void centerWithinStaysInsideOuterArea() {
        var outer = new Crop(1000, 500, 1500, 1000);
        var inner = Crop.centerWithin(Ratio.WIDE, outer);

        assertThat(inner.x()).isGreaterThanOrEqualTo(outer.x());
        assertThat(inner.y()).isGreaterThanOrEqualTo(outer.y());
        assertThat(inner.x() + inner.w()).isLessThanOrEqualTo(outer.x() + outer.w());
        assertThat(inner.y() + inner.h()).isLessThanOrEqualTo(outer.y() + outer.h());
        assertThat(Ratio.WIDE.matches(inner.w(), inner.h())).isTrue();
        assertThat(inner.w()).isEqualTo(1500);
    }
}
