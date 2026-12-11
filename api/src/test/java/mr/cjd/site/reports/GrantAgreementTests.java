package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US2.4 : convention en PDF, espace privé, lecture réservée et jamais mise en cache. */
class GrantAgreementTests extends ReportsIntegrationTest {

    @Test
    void pdfIsStoredPrivatelyAndReplaced() {
        var grant = grant(treasurer(), "Bailleur X", 10_000);
        var path = GRANTS + "/" + grant.get("id").asString() + "/agreement";
        expected(treasurer().get(path), HttpStatus.NOT_FOUND);

        var attached = json(
                expected(treasurer().putFile(path, "file", "convention.pdf", "application/pdf", pdf()), HttpStatus.OK));
        assertThat(attached.get("hasAgreement").asBoolean()).isTrue();
        var firstKey = jdbc.queryForObject("select agreement_key from grant_funding", String.class);
        assertThat(firstKey).startsWith("private/agreements/");

        var read = expected(treasurer().get(path), HttpStatus.OK);
        assertThat(read.header("Cache-Control")).contains("no-store");
        assertThat(read.header("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(read.header("Content-Security-Policy")).isEqualTo("sandbox");
        assertThat(read.header("Content-Type")).startsWith("application/pdf");

        expected(treasurer().putFile(path, "file", "v2.pdf", "application/pdf", pdf()), HttpStatus.OK);
        var secondKey = jdbc.queryForObject("select agreement_key from grant_funding", String.class);
        assertThat(secondKey).isNotEqualTo(firstKey);
        expected(treasurer().get(path), HttpStatus.OK);
        assertThat(auditActions()).contains("grant.agreement.attached");
        assertThat(String.join(" ", jdbc.queryForList("select label from audit_log", String.class)))
                .doesNotContain("%PDF");
    }

    @Test
    void onlyPdfUnderTheLimit() {
        var grant = grant(treasurer(), "Bailleur X", 10_000);
        var path = GRANTS + "/" + grant.get("id").asString() + "/agreement";
        expected(
                treasurer().putFile(path, "file", "photo.pdf", "application/pdf", jpeg()),
                HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        var heavy = new byte[16 * 1024 * 1024];
        System.arraycopy(pdf(), 0, heavy, 0, pdf().length);
        assertThat(treasurer()
                        .putFile(path, "file", "lourd.pdf", "application/pdf", heavy)
                        .status())
                .isEqualTo(413);
        assertThat(jdbc.queryForObject("select count(*) from grant_funding where agreement_key is null", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void readingIsReservedToFinance() {
        var grant = grant(treasurer(), "Bailleur X", 10_000);
        var path = GRANTS + "/" + grant.get("id").asString() + "/agreement";
        expected(treasurer().putFile(path, "file", "convention.pdf", "application/pdf", pdf()), HttpStatus.OK);
        assertThat(browser().get(path).status()).isEqualTo(401);
        expected(openSession("EDITOR").browser().get(path), HttpStatus.FORBIDDEN);
    }
}
