package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import mr.cjd.site.common.BilingualText;
import org.junit.jupiter.api.Test;

/** Avertissements de la version de travail : arabe manquant, chiffres à confirmer. */
class FindingsContentTests {

    @Test
    void nullsBecomeEmptyValues() {
        var content = new FindingsContent(null, null, null, null);

        assertThat(content.title()).isEqualTo(BilingualText.EMPTY);
        assertThat(content.keyFigures()).isEmpty();
        assertThat(content.examResults()).isEmpty();
        assertThat(content.empty()).isTrue();
        assertThat(new ExamResult(1, 2, null, null).toConfirm()).isFalse();
    }

    @Test
    void emptyArFieldsListsPathsWhoseFrenchIsFilled() {
        var content = new FindingsContent(
                new BilingualText("Titre", null),
                new BilingualText("Texte", "نص"),
                List.of(new KeyFigure("1", new BilingualText("a", null))),
                List.of(
                        new ExamResult(1, 2, new BilingualText("b", "ب"), false),
                        new ExamResult(1, 2, new BilingualText("c", null), false),
                        new ExamResult(1, 2, new BilingualText(null, null), false)));

        assertThat(content.emptyArFields()).containsExactly("title", "keyFigures[0].label", "examResults[1].label");
    }

    @Test
    void toConfirmCountCountsFlaggedResults() {
        var content = new FindingsContent(
                null,
                null,
                null,
                List.of(
                        new ExamResult(57, 73, null, true),
                        new ExamResult(11, 34, null, false),
                        new ExamResult(1, 2, null, true)));

        assertThat(content.toConfirmCount()).isEqualTo(2);
    }
}
