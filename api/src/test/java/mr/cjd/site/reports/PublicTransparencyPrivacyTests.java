package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SC-003 : aucune donnée nominative ni montant d'opération dans la synthèse publique. */
class PublicTransparencyPrivacyTests extends ReportsIntegrationTest {

    private static final String[] SECRETS = {
        "Zeinabou Témoin", "Librairie Témoin", "Fournitures Témoin", "CONV-TEMOIN-42", "Recette Témoin", "77777"
    };

    @Test
    void publicResponseAndFrozenCopyHoldNoPersonalData() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        // Membre nommé (SPEC 014).
        var member = new LinkedHashMap<String, Object>();
        member.put("name", SECRETS[0]);
        member.put("phone", "37000001");
        member.put("joinedOn", LocalDate.now().minusMonths(1).toString());
        expected(admin.post("/api/admin/members", body(member)), HttpStatus.CREATED);
        // Recette au libellé connu, montant reconnaissable.
        var income =
                with(with(income(cash, 77_777, SECRETS[4]), "date", closedDay(1).toString()), "categoryId", DONATION);
        record(admin, income);
        // Dépense avec bénéficiaire et libellé connus.
        var expense = with(
                with(
                        with(
                                expense(cash, 3_333, SECRETS[2], receipt(treasurer())),
                                "date",
                                closedDay(2).toString()),
                        "categoryId",
                        COURSES),
                "payee",
                SECRETS[1]);
        var expenseId = id(record(treasurer(), expense));
        validate(admin, expenseId);
        // Subvention avec référence de convention connue.
        var grant = new LinkedHashMap<String, Object>();
        grant.put("funder", "Bailleur public");
        grant.put("title", "Projet");
        grant.put("grantedAmount", 1_000);
        grant.put("startDate", currentYear().firstDay().toString());
        grant.put("endDate", currentYear().lastDay().toString());
        grant.put("agreementReference", SECRETS[3]);
        var grantId = json(expected(treasurer().post(GRANTS, body(grant)), HttpStatus.CREATED))
                .get("id")
                .asString();
        // Une autre recette « Autre » : le montant du don, qui la rejoint, n'apparaît nulle part.
        incomeOn(admin, cash, closedDay(1), 1_000, OTHER_INCOME);
        int year = closedYear();
        expected(saveDraft(admin, year, ReportsIntegrationTest::completeArabic), HttpStatus.OK);
        expected(publish(admin, year), HttpStatus.OK);

        var frozen = jdbc.queryForObject(
                "select published::text from transparency_report where fiscal_year = ?", String.class, year);
        for (var lang : new String[] {"fr", "ar"}) {
            var body = expected(browser().get("/api/public/transparency?lang=" + lang), HttpStatus.OK)
                    .body();
            // Un seul don : ni ligne « Don », ni nombre de dons.
            assertThat(body).doesNotContain("donationsGrouped");
            assertThat(body).doesNotContain("\"Don\"").doesNotContain("تبرع").contains("\"donationCount\":0");
            for (var secret : SECRETS) {
                assertThat(body).doesNotContain(secret);
            }
            assertThat(body).doesNotContain(grantId).doesNotContain(expenseId.toString());
            assertThat(body).doesNotContainPattern("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
        }
        for (var secret : SECRETS) {
            assertThat(frozen).doesNotContain(secret);
        }
        assertThat(frozen).doesNotContainPattern("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
    }
}
