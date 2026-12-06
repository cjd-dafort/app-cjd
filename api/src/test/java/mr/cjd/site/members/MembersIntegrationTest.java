package mr.cjd.site.members;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.cashbook.CashBookIntegrationTest;
import mr.cjd.site.cashbook.api.FiscalYear;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Base des tests de la SPEC 014 : membres, barème et paiements par l'API. */
abstract class MembersIntegrationTest extends CashBookIntegrationTest {

    static final String MEMBERS = "/api/admin/members";
    static final String DUES = "/api/admin/dues";
    private static int phoneCounter = 20000000;

    static int currentYear() {
        return FiscalYear.of(LocalDate.now()).start();
    }

    static synchronized String nextPhone() {
        return String.valueOf(++phoneCounter);
    }

    static Map<String, Object> memberFields(String name, String phone) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("name", name);
        fields.put("phone", phone);
        fields.put("joinedOn", LocalDate.now().minusMonths(1).toString());
        return fields;
    }

    UUID member(TestHttpClient browser, String name) {
        return id(json(expected(browser.post(MEMBERS, body(memberFields(name, nextPhone()))), HttpStatus.CREATED)));
    }

    /** Exercice précédent : ses douze mois sont échus, ce qui rend les statuts indépendants de la date du jour. */
    static int pastYear() {
        return currentYear() - 1;
    }

    /** Barème mensuel d'un exercice, délai de grâce par défaut (30 jours). */
    void scale(TestHttpClient admin, int year, long monthly) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("amount", monthly);
        var existing = admin.get(DUES + "/scales/" + year);
        if (existing.status() == 200) {
            fields.put("version", json(existing).get("version").asInt());
        }
        expected(admin.put(DUES + "/scales/" + year, body(fields)), HttpStatus.OK);
    }

    /** Barème mensuel de l'exercice courant. */
    void currentScale(TestHttpClient admin, long monthly) {
        scale(admin, currentYear(), monthly);
    }

    static Map<String, Object> payment(UUID account, long amount) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("amount", amount);
        fields.put("paidOn", LocalDate.now().toString());
        fields.put("accountId", account);
        return fields;
    }

    TestHttpClient.Reply pay(TestHttpClient browser, UUID member, int year, Map<String, Object> fields) {
        return browser.post(DUES + "/" + member + "/" + year + "/payments", body(fields));
    }

    JsonNode overview(TestHttpClient browser, int year) {
        return json(expected(browser.get(DUES + "?fiscalYear=" + year), HttpStatus.OK));
    }

    static JsonNode lineOf(JsonNode overview, UUID member) {
        for (var line : overview.get("lines")) {
            if (line.get("memberId").asString().equals(member.toString())) {
                return line;
            }
        }
        throw new AssertionError("Membre absent du suivi : " + member);
    }

    long dueIncomes() {
        return jdbc.queryForObject(
                "select coalesce(sum(case when t.reversal_of_id is null then t.amount else -t.amount end), 0)"
                        + " from cash_transaction t where t.category_id = ?::uuid",
                Long.class,
                DUE.toString());
    }
}
