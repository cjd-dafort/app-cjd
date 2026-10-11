package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import mr.cjd.site.common.BilingualText;
import org.junit.jupiter.api.Test;

/** FR-011, US4 : complétude de l'arabe et champs arabes manquants. */
class ActionContentTests {

    @Test
    void missingArabicDescriptionGivesThreeOfFour() {
        var content = new ActionContent(
                null,
                LocalDate.parse("2026-07-04"),
                2025,
                new BilingualText("Dafort", "دافورت"),
                new BilingualText("Titre", "عنوان"),
                new BilingualText("Description", null),
                new BilingualText("Mention", "ملاحظة"),
                false,
                List.of(new ActionResult(1, 2, new BilingualText("admis", null))));

        assertThat(content.arCompleteness()).isEqualTo(new ActionContent.Completeness(3, 4));
        assertThat(content.emptyArFields()).containsExactly("description", "results[0].label");
        assertThat(ActionContent.labelOf("results[0].label")).isEqualTo("Résultat 1");
    }

    @Test
    void onlyFilledFrenchFieldsCount() {
        var content =
                new ActionContent(null, null, 2025, null, new BilingualText("Titre", "عنوان"), null, null, false, null);
        assertThat(content.arCompleteness()).isEqualTo(new ActionContent.Completeness(1, 1));
        assertThat(content.emptyArFields()).isEmpty();
    }
}
