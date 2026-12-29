package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.content.api.FindingsApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US3-4, FR-009 : le tableau de bord (SPEC 011) peut compter les chiffres à confirmer de la version publiée. */
class FindingsDashboardCountTests extends FindingsIntegrationTest {

    @Autowired
    private FindingsApi findings;

    @Test
    void countsPublishedResultsToConfirmOnly() {
        var admin = openSession("ADMIN").browser();
        assertThat(findings.toConfirmCount()).isZero();

        expected(saveAndPublish(admin, publishableInput()), HttpStatus.OK);
        // Une version publiée avant la SPEC 032 peut encore porter un chiffre à confirmer : l'API ne le publie plus.
        jdbc.update("update findings set exam_results = jsonb_set(exam_results, '{0,toConfirm}', 'true')");
        assertThat(findings.toConfirmCount()).isEqualTo(1);

        // un brouillon non publié ne change pas le compte
        saveAndReadVersion(
                admin,
                publishableInput().examResult(57, 73, "brevet", "شهادة", true).examResult(1, 2, "autre", "آخر", true));
        assertThat(findings.toConfirmCount()).isEqualTo(1);
    }
}
