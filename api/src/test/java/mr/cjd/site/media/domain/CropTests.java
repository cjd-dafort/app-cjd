package mr.cjd.site.media.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.common.ApiError;
import org.junit.jupiter.api.Test;

class CropTests {

    @Test
    void areaInsideImageWithRightRatioIsValid() {
        assertThatCode(() -> new Crop(10, 20, 300, 200).validate(Slot.ACTION, 1000, 800))
                .doesNotThrowAnyException();
        assertThatCode(() -> new Crop(0, 0, 400, 400).validate(Slot.PORTRAIT, 400, 400))
                .doesNotThrowAnyException();
    }

    @Test
    void onePixelRoundingIsTolerated() {
        // 301 × 2/3 = 200,67 : 201 ou 200 passent, 203 non.
        assertThatCode(() -> new Crop(0, 0, 301, 201).validate(Slot.ACTION, 1000, 800))
                .doesNotThrowAnyException();
        assertThatCode(() -> new Crop(0, 0, 301, 200).validate(Slot.ACTION, 1000, 800))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> new Crop(0, 0, 301, 203).validate(Slot.ACTION, 1000, 800))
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
                    assertThat(e.getMessage()).contains("3:2");
                });
        assertThatThrownBy(() -> new Crop(0, 0, 300, 200).validate(Slot.PORTRAIT, 1000, 800))
                .isInstanceOf(ApiError.class);
    }

    @Test
    void areaOutsideImageOrTooSmallIsRejected() {
        assertThatThrownBy(() -> new Crop(900, 0, 300, 200).validate(Slot.ACTION, 1000, 800))
                .isInstanceOf(ApiError.class);
        assertThatThrownBy(() -> new Crop(0, 700, 300, 200).validate(Slot.ACTION, 1000, 800))
                .isInstanceOf(ApiError.class);
        assertThatThrownBy(() -> new Crop(-1, 0, 300, 200).validate(Slot.ACTION, 1000, 800))
                .isInstanceOf(ApiError.class);
        assertThatThrownBy(() -> new Crop(0, 0, 31, 31).validate(Slot.PORTRAIT, 1000, 800))
                .isInstanceOf(ApiError.class);
    }

    @Test
    void centeringProducesLargestAreaWithRightRatio() {
        var landscape = Crop.center(Slot.ACTION, 4000, 2000); // plus large que 3:2
        assertThat(landscape).isEqualTo(new Crop(500, 0, 3000, 2000));
        var portrait = Crop.center(Slot.ACTION, 2000, 4000); // plus haut que 3:2
        assertThat(portrait).isEqualTo(new Crop(0, 1333, 2000, 1333));
        var square = Crop.center(Slot.PORTRAIT, 4000, 3000);
        assertThat(square).isEqualTo(new Crop(500, 0, 3000, 3000));
        // Le recadrage par défaut est toujours valide.
        for (var e : Slot.values()) {
            var zone = Crop.center(e, 4032, 3024);
            assertThatCode(() -> zone.validate(e, 4032, 3024)).doesNotThrowAnyException();
        }
    }
}
