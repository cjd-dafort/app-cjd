package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import mr.cjd.site.common.ApiError;
import org.junit.jupiter.api.Test;

class AboutValidationTests {

    private static AboutValidation.Raw raw(String title, List<AboutValidation.RawMission> missions) {
        return new AboutValidation.Raw(title, null, null, null, null, null, null, null, missions);
    }

    private static List<String> fieldsOf(ApiError error) {
        return error.errors().stream().map(ApiError.FieldError::field).toList();
    }

    @Test
    void cleansTextsAndTurnsBlanksIntoNull() {
        var content = AboutValidation.clean(raw("  Titre \n  propre ", List.of()));

        assertThat(content.titleFr()).isEqualTo("Titre propre");
        assertThat(content.titleAr()).isNull();
        assertThat(content.missions()).isEmpty();
    }

    @Test
    void keepsMissionOrder() {
        var content = AboutValidation.clean(raw(
                null, List.of(new AboutValidation.RawMission("B", "ب"), new AboutValidation.RawMission("A", null))));

        assertThat(content.missions()).extracting(AboutContent.Mission::labelFr).containsExactly("B", "A");
        assertThat(content.missions().get(1).labelAr()).isNull();
    }

    @Test
    void reportsEveryErrorAtOnce() {
        assertThatThrownBy(() ->
                        AboutValidation.clean(raw("x".repeat(91), List.of(new AboutValidation.RawMission(null, "ب")))))
                .isInstanceOfSatisfying(
                        ApiError.class,
                        e -> assertThat(fieldsOf(e)).containsExactlyInAnyOrder("title.fr", "missions[0].label.fr"));
    }

    @Test
    void forbiddenCharactersAreReportedOncePerField() {
        assertThatThrownBy(
                        () -> AboutValidation.clean(raw(null, List.of(new AboutValidation.RawMission("‮abc", null)))))
                .isInstanceOfSatisfying(ApiError.class, e -> {
                    assertThat(fieldsOf(e)).containsExactly("missions[0].label.fr");
                    assertThat(e.errors().get(0).message()).isEqualTo(AboutValidation.FORBIDDEN);
                });
    }

    @Test
    void countsCodePointsNotUtf16Units() {
        var emoji = "😀".repeat(90); // 90 points de code, 180 unités UTF-16
        assertThat(AboutValidation.clean(raw(emoji, List.of())).titleFr()).isEqualTo(emoji);
    }
}
