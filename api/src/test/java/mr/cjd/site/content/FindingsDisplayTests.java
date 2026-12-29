package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-007, FR-014, US2-1, US3-1 : ce que voit le visiteur, dans sa langue, dans l'ordre publié. */
class FindingsDisplayTests extends FindingsIntegrationTest {

    @Test
    void nothingPublishedGivesPlaceholdersAndEmptyLists() {
        var site = json(readPublic("ar"));

        assertThat(site.get("title").isNull()).isTrue();
        assertThat(site.get("explanation").isNull()).isTrue();
        assertThat(site.get("keyFigures")).isEmpty();
        assertThat(site.get("examResults")).isEmpty();
        assertThat(site.get("preview").asBoolean()).isFalse();
    }

    @Test
    void arabicSiteShowsArabicLabelsInPublishedOrder() {
        var admin = openSession("ADMIN").browser();
        expected(saveAndPublish(admin, publishableInput()), HttpStatus.OK);

        var site = json(readPublic("ar"));

        assertThat(site.get("keyFigures").get(0).get("label").asText()).isEqualTo("نسبة النجاح في شهادة الإعدادية");
        assertThat(site.get("examResults").get(1).get("label").asText()).isEqualTo("مترشحًا للباكالوريا نجحوا في 2025");
    }

    @Test
    void elementWithoutLabelInLanguageIsHidden() {
        var admin = openSession("ADMIN").browser();
        var input = new InputData()
                .title("Titre", null)
                .explanation("Texte", "نص")
                .keyFigure("0 %", "brevet", "شهادة")
                .keyFigure("14 %", "concours", null)
                .examResult(11, 34, "bac 2026", "باك 2026")
                .examResult(57, 73, "brevet 2026", null, false);
        expected(saveAndPublish(admin, input), HttpStatus.OK);

        var ar = json(readPublic("ar"));
        var fr = json(readPublic("fr"));

        assertThat(ar.get("title").isNull()).as("titre arabe vide → repère").isTrue();
        assertThat(ar.get("keyFigures")).hasSize(1);
        assertThat(ar.get("examResults")).hasSize(1);
        assertThat(fr.get("keyFigures")).hasSize(2);
        assertThat(fr.get("examResults")).hasSize(2);
    }

    @Test
    void toConfirmIsExposedForBrackets() {
        var admin = openSession("ADMIN").browser();
        expected(
                saveAndPublish(admin, publishableInput().examResult(57, 73, "brevet 2026", "شهادة 2026", false)),
                HttpStatus.OK);
        // Version publiée avant la SPEC 032 : le site garde ses crochets.
        jdbc.update("update findings set exam_results = jsonb_set(exam_results, '{2,toConfirm}', 'true')");

        var result = json(readPublic("fr")).get("examResults").get(2);

        assertThat(result.get("admitted").asInt()).isEqualTo(57);
        assertThat(result.get("total").asInt()).isEqualTo(73);
        assertThat(result.get("toConfirm").asBoolean()).isTrue();
        assertThat(json(readPublic("fr"))
                        .get("examResults")
                        .get(0)
                        .get("toConfirm")
                        .asBoolean())
                .isFalse();
    }
}
