package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import mr.cjd.site.common.BilingualText;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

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
                List.of(new ActionResult("1 / 2", new BilingualText("admis", null))));

        assertThat(content.arCompleteness()).isEqualTo(new ActionContent.Completeness(3, 4));
        assertThat(content.emptyArFields()).containsExactly("description", "results[0].label");
        assertThat(ActionContent.labelOf("results[0].label")).isEqualTo("Chiffre 1");
    }

    @Test
    void onlyFilledFrenchFieldsCount() {
        var content =
                new ActionContent(null, null, 2025, null, new BilingualText("Titre", "عنوان"), null, null, false, null);
        assertThat(content.arCompleteness()).isEqualTo(new ActionContent.Completeness(1, 1));
        assertThat(content.emptyArFields()).isEmpty();
    }

    @Test
    void arabicIsPublishableWithTitleAndDescriptionWhenFrenchHasOne() {
        assertThat(arabic("عنوان", "Description", "وصف").arPublishable()).isTrue();
        assertThat(arabic("عنوان", null, null).arPublishable()).isTrue();
        assertThat(arabic("عنوان", "Description", null).arPublishable()).isFalse();
        assertThat(arabic(null, "Description", "وصف").arPublishable()).isFalse();
    }

    private static ActionContent arabic(String title, String descriptionFr, String descriptionAr) {
        return new ActionContent(
                null,
                null,
                2025,
                null,
                new BilingualText("Titre", title),
                new BilingualText(descriptionFr, descriptionAr),
                null,
                false,
                null);
    }

    @Test
    void figuresSavedBeforeSpec0063AreRead() {
        var json = """
                {"title":{"fr":"T","ar":null},"schoolYear":2025,"featured":false,"results":[
                 {"admitted":11,"total":34,"label":{"fr":"admis","ar":null}},
                 {"admitted":23,"total":23,"label":{"fr":"candidats","ar":null}},
                 {"value":"57","label":{"fr":"élèves","ar":null}}]}""";

        var content = JsonMapper.builder().build().readValue(json, ActionContent.class);

        assertThat(content.results()).extracting(ActionResult::value).containsExactly("11 / 34", "23", "57");
    }
}
