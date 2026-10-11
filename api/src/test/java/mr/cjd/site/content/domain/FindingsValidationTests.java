package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.BilingualText;
import org.junit.jupiter.api.Test;

/** R-05 : règles d'enregistrement et de publication du constat, indépendamment de l'API. */
class FindingsValidationTests {

    private static BilingualText text(String fr, String ar) {
        return new BilingualText(fr, ar);
    }

    private static Map<String, String> errors(List<FieldError> errors) {
        return errors.stream().collect(Collectors.toMap(FieldError::field, FieldError::message, (a, b) -> a));
    }

    private static Map<String, String> normalizeErrors(FindingsContent content) {
        return errors(FindingsValidation.normalize(content).errors());
    }

    private static ExamResult result(Integer admitted, Integer total) {
        return new ExamResult(admitted, total, text("libellé", "نص"), false);
    }

    @Test
    void emptyContentIsValidForSaving() {
        assertThat(FindingsValidation.normalize(FindingsContent.EMPTY).errors()).isEmpty();
    }

    @Test
    void textsAreNormalizedAndBlankBecomesNull() {
        var content = new FindingsContent(text("  Un   titre \n", "   "), null, null, null);

        var normalized = FindingsValidation.normalize(content).content();

        assertThat(normalized.title()).isEqualTo(text("Un titre", null));
    }

    @Test
    void lengthLimits() {
        var content = new FindingsContent(
                text("t".repeat(141), null),
                text(null, "ش".repeat(601)),
                List.of(new KeyFigure("1".repeat(13), text("l".repeat(81), null))),
                List.of(new ExamResult(1, 2, text(null, "ن".repeat(161)), false)));

        assertThat(normalizeErrors(content))
                .containsEntry("title.fr", "140 caractères au plus")
                .containsEntry("explanation.ar", "600 caractères au plus")
                .containsEntry("keyFigures[0].value", "12 caractères au plus")
                .containsEntry("keyFigures[0].label.fr", "80 caractères au plus")
                .containsEntry("examResults[0].label.ar", "160 caractères au plus");
    }

    @Test
    void forbiddenCharactersAreRejected() {
        var content = new FindingsContent(text("Titre ‮ inversé", null), null, null, null);

        assertThat(normalizeErrors(content)).containsEntry("title.fr", "Caractères non autorisés");
    }

    @Test
    void invisibleFormatCharactersAreRejectedButArabicMarksAreTolerated() {
        // Un titre réduit à une espace de largeur nulle s'afficherait vide au lieu du repère (principe V).
        for (var invisible : new String[] {"\u200B", "\u2060", "\uFEFF", "\u200D"}) {
            var content = new FindingsContent(text(invisible, null), null, null, null);
            assertThat(normalizeErrors(content)).as(invisible).containsEntry("title.fr", "Caractères non autorisés");
        }
        var arabic = new FindingsContent(text(null, "\u200Fعنوان\u061C"), null, null, null);
        assertThat(normalizeErrors(arabic)).isEmpty();
    }

    @Test
    void oversizedListIsRejectedWithoutWalkingItsElements() {
        var huge = java.util.Collections.nCopies(100_000, new KeyFigure(null, null));

        var errors = normalizeErrors(new FindingsContent(null, null, huge, null));

        assertThat(errors).containsOnlyKeys("keyFigures");
    }

    @Test
    void listBounds() {
        var figure = new KeyFigure("1", text("a", "ب"));
        var content = new FindingsContent(
                null, null, List.of(figure, figure, figure), java.util.Collections.nCopies(9, result(1, 2)));

        assertThat(normalizeErrors(content))
                .containsEntry("keyFigures", "2 maximum")
                .containsEntry("examResults", "8 maximum");
    }

    @Test
    void admittedAboveTotalIsRejected() {
        var content = new FindingsContent(null, null, null, List.of(result(40, 34)));

        assertThat(normalizeErrors(content))
                .containsEntry("examResults[0].admitted", "Le nombre d'admis ne peut pas dépasser le total");
    }

    @Test
    void numbersMustBePresentAndInRange() {
        var content = new FindingsContent(
                null, null, null, List.of(result(null, null), result(-1, 10), result(0, 0), result(1, 100_001)));

        assertThat(normalizeErrors(content))
                .containsEntry("examResults[0].admitted", "Nombre entier attendu")
                .containsEntry("examResults[0].total", "Nombre entier attendu")
                .containsEntry("examResults[1].admitted", "Nombre positif attendu")
                .containsEntry("examResults[2].total", "Entre 1 et 100 000")
                .containsEntry("examResults[3].total", "Entre 1 et 100 000");
    }

    @Test
    void zeroAdmittedAndEqualTotalAreValid() {
        var content = new FindingsContent(null, null, null, List.of(result(0, 34), result(34, 34)));

        assertThat(normalizeErrors(content)).isEmpty();
    }

    @Test
    void keyFigureValueIsRequired() {
        var content = new FindingsContent(null, null, List.of(new KeyFigure("  ", text("a", null))), null);

        assertThat(normalizeErrors(content)).containsEntry("keyFigures[0].value", "Valeur obligatoire");
    }

    @Test
    void publicationRequiresFrenchTextsAndLabels() {
        var content = new FindingsContent(
                text(null, "عنوان"),
                text(null, null),
                List.of(new KeyFigure("1", text(null, "ب"))),
                List.of(new ExamResult(1, 2, text(null, "ن"), false)));

        assertThat(errors(FindingsValidation.forPublication(content)))
                .containsOnlyKeys("title.fr", "explanation.fr", "keyFigures[0].label.fr", "examResults[0].label.fr")
                .containsValue("À renseigner pour publier");
    }

    @Test
    void arabicMissingDoesNotBlockPublication() {
        var content = new FindingsContent(
                text("Titre", null),
                text("Texte", null),
                List.of(new KeyFigure("1", text("a", null))),
                List.of(new ExamResult(1, 2, text("b", null), false)));

        assertThat(FindingsValidation.forPublication(content)).isEmpty();
    }
}
