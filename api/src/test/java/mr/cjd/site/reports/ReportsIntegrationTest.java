package mr.cjd.site.reports;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.cashbook.CashBookIntegrationTest;
import mr.cjd.site.cashbook.api.FiscalYear;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Base des tests des rapports (SPEC 015) : opérations de caisse datées, validées ou annulées par l'API. */
public abstract class ReportsIntegrationTest extends CashBookIntegrationTest {

    protected static final UUID COURSES = UUID.fromString("00000000-0000-7013-8000-000000000006");
    protected static final UUID TRANSPORT = UUID.fromString("00000000-0000-7013-8000-000000000007");

    /** Exercice en cours. */
    protected static FiscalYear currentYear() {
        return FiscalYear.of(LocalDate.now());
    }

    /** {@code n}-ième jour de l'exercice en cours, jamais après aujourd'hui (la caisse refuse les dates futures). */
    protected static LocalDate day(int n) {
        var date = currentYear().firstDay().plusDays(n);
        return date.isAfter(LocalDate.now()) ? LocalDate.now() : date;
    }

    /** Recette validée datée. */
    protected UUID incomeOn(TestHttpClient admin, UUID account, LocalDate date, long amount, UUID category) {
        var fields = with(
                with(income(account, amount, "Recette du " + date), "date", date.toString()), "categoryId", category);
        return id(record(admin, fields));
    }

    private TestHttpClient treasurer;

    /** Trésorier qui saisit les dépenses : celui qui saisit ne valide pas (SPEC 013). */
    protected TestHttpClient treasurer() {
        if (treasurer == null) {
            treasurer = openSession("TREASURER").browser();
        }
        return treasurer;
    }

    /** Dépense datée saisie par le trésorier, validée par l'administrateur. */
    protected UUID expenseOn(TestHttpClient admin, UUID account, LocalDate date, long amount, UUID category) {
        var id = pendingExpenseOn(treasurer(), account, date, amount, category);
        validate(admin, id);
        return id;
    }

    /** Dépense datée laissée à valider. */
    protected UUID pendingExpenseOn(TestHttpClient browser, UUID account, LocalDate date, long amount, UUID category) {
        var fields = with(
                with(expense(account, amount, "Dépense du " + date, receipt(browser)), "date", date.toString()),
                "categoryId",
                category);
        return id(record(browser, fields));
    }

    protected void validate(TestHttpClient admin, UUID id) {
        expected(
                admin.post(
                        BASE + "/transactions/" + id + "/validate",
                        versioned(id, "{\"confirmedWarnings\":[\"NEGATIVE_BALANCE\",\"DUPLICATE\"]}")),
                HttpStatus.OK);
    }

    /** Annule l'opération ; renvoie l'identifiant de la contre-passation. */
    protected UUID cancel(TestHttpClient admin, UUID id) {
        var cancelled = json(expected(
                admin.post(BASE + "/transactions/" + id + "/cancel", versioned(id, body(Map.of("reason", "Erreur")))),
                HttpStatus.OK));
        return UUID.fromString(cancelled.get("reversedById").asString());
    }

    protected static final String GRANTS = "/api/admin/grants";
    protected static final String ALLOCATIONS = "/api/admin/allocations";

    /** Subvention en cours, créée par l'API. */
    protected JsonNode grant(TestHttpClient browser, String funder, long amount) {
        var fields = new java.util.LinkedHashMap<String, Object>();
        fields.put("funder", funder);
        fields.put("title", "Cours du bac " + currentYear().label());
        fields.put("grantedAmount", amount);
        fields.put("startDate", currentYear().firstDay().toString());
        fields.put("endDate", currentYear().lastDay().toString());
        fields.put("agreementReference", "CONV-2026-01");
        return json(expected(browser.post(GRANTS, body(fields)), HttpStatus.CREATED));
    }

    /** Rattache l'opération à la subvention et/ou à l'action ; renvoie la réponse brute. */
    protected TestHttpClient.Reply allocate(TestHttpClient browser, UUID transaction, Object grantId, Object actionId) {
        var current = json(expected(browser.get(ALLOCATIONS + "/" + transaction), HttpStatus.OK));
        var fields = new java.util.LinkedHashMap<String, Object>();
        fields.put("grantId", grantId);
        fields.put("actionId", actionId);
        fields.put(
                "version",
                current.get("version").isNull() ? null : current.get("version").asInt());
        return browser.put(ALLOCATIONS + "/" + transaction, JSON.writeValueAsString(fields));
    }

    protected JsonNode getJson(TestHttpClient browser, String path) {
        return json(expected(browser.get(path), HttpStatus.OK));
    }
}
