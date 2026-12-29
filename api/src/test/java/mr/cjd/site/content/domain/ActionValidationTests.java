package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.BilingualText;
import org.junit.jupiter.api.Test;

/** R-11 : règles d'enregistrement et de publication d'une action. */
class ActionValidationTests {

    private static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");
    private static final Clock CLOCK =
            Clock.fixed(LocalDate.parse("2026-10-11").atStartOfDay(ZONE).toInstant(), ZONE);

    private static ActionContent content(BilingualText title, List<ActionResult> results) {
        return new ActionContent(null, LocalDate.parse("2026-07-04"), 2025, null, title, null, null, false, results);
    }

    private static List<String> fields(List<FieldError> errors) {
        return errors.stream().map(FieldError::field).toList();
    }

    @Test
    void frenchTitleIsRequired() {
        var errors = ActionValidation.normalize(content(new BilingualText("  ", "عنوان"), List.of()), CLOCK)
                .errors();
        assertThat(errors).containsExactly(new FieldError("title.fr", "Le titre est obligatoire"));
    }

    @Test
    void dateAndSchoolYearAreChecked() {
        var raw = new ActionContent(null, null, 2023, null, new BilingualText("T", null), null, null, false, null);
        assertThat(fields(ActionValidation.normalize(raw, CLOCK).errors())).containsExactly("date", "schoolYear");
    }

    @Test
    void figureNeedsADigitOrAPlaceholder() {
        var label = new BilingualText("admis", null);
        var raw = content(
                new BilingualText("T", null),
                List.of(
                        new ActionResult("[À CONFIRMER]", label),
                        new ActionResult("beaucoup", label),
                        new ActionResult(" ", label)));
        assertThat(ActionValidation.normalize(raw, CLOCK).errors())
                .containsExactly(
                        new FieldError("results[1].value", "Indiquez un chiffre"),
                        new FieldError("results[2].value", "Indiquez un chiffre"));
    }

    @Test
    void atMostThreeFigures() {
        var one = new ActionResult("1", BilingualText.EMPTY);
        var raw = content(new BilingualText("T", null), List.of(one, one, one, one));
        assertThat(ActionValidation.normalize(raw, CLOCK).errors())
                .containsExactly(new FieldError("results", "3 maximum"));
    }

    @Test
    void lengthsAndForbiddenCharacters() {
        var raw = new ActionContent(
                null,
                LocalDate.parse("2026-07-04"),
                2025,
                new BilingualText("p".repeat(81), null),
                new BilingualText("T‮", null),
                new BilingualText(null, "و".repeat(301)),
                null,
                false,
                List.of());
        assertThat(fields(ActionValidation.normalize(raw, CLOCK).errors()))
                .containsExactlyInAnyOrder("place.fr", "title.fr", "description.ar");
    }

    @Test
    void publicationRequiresFrenchDescriptionAndFigureLabels() {
        var normalized = ActionValidation.normalize(
                        content(
                                new BilingualText("T", null),
                                List.of(new ActionResult("1 / 2", new BilingualText(null, "ناجح")))),
                        CLOCK)
                .content();
        assertThat(fields(ActionValidation.forPublication(normalized)))
                .containsExactly("description.fr", "results[0].label.fr");
    }
}
