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

        expected(saveAndPublish(admin, publishableInput().examResult(57, 73, "brevet", "شهادة", true)), HttpStatus.OK);
        assertThat(findings.toConfirmCount()).isEqualTo(1);

        // un brouillon non publié ne change pas le compte
        saveAndReadVersion(
                admin,
                publishableInput().examResult(57, 73, "brevet", "شهادة", true).examResult(1, 2, "autre", "آخر", true));
        assertThat(findings.toConfirmCount()).isEqualTo(1);
    }
}
