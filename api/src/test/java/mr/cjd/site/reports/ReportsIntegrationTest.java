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

    /** Subvention créée par l'API, sans statut : « Accordée ». */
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

    /** Corps de modification d'une subvention : ses valeurs actuelles et sa version. */
    protected static Map<String, Object> grantFields(JsonNode grant) {
        var fields = new java.util.LinkedHashMap<String, Object>();
        for (var name : java.util.List.of(
                "funder",
                "title",
                "titleAr",
                "grantedAmount",
                "startDate",
                "endDate",
                "agreementReference",
                "actionId",
                "partnerId",
                "status",
                "version")) {
            fields.put(name, grant.get(name));
        }
        return fields;
    }

    protected JsonNode updateGrant(TestHttpClient browser, JsonNode grant, Map<String, Object> changes) {
        var fields = grantFields(grant);
        fields.putAll(changes);
        return json(expected(
                browser.put(GRANTS + "/" + grant.get("id").asString(), JSON.writeValueAsString(fields)),
                HttpStatus.OK));
    }

    protected JsonNode changeStatus(TestHttpClient browser, String grantId, String status) {
        return updateGrant(browser, getJson(browser, GRANTS + "/" + grantId), Map.of("status", status));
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

    protected static final String TRANSPARENCY = "/api/admin/transparency";

    /** Partenaire visible avec logo (SPEC 007), pour le logo d'un bailleur cité. */
    protected UUID partner(TestHttpClient admin, String name) {
        var image = mr.cjd.site.media.ImageFactory.jpeg(mr.cjd.site.media.ImageFactory.realisticPhoto(600, 600));
        var media = json(expected(
                admin.postFile(
                        "/api/admin/media", Map.of("slot", "PARTNER_LOGO"), "file", "logo.jpg", "image/jpeg", image),
                HttpStatus.CREATED));
        var fields = new java.util.LinkedHashMap<String, Object>();
        fields.put("name", name);
        fields.put("logoId", media.get("id").asString());
        return id(json(expected(admin.post("/api/admin/partners", body(fields)), HttpStatus.CREATED)));
    }

    /** Brouillon de l'exercice (créé à la première lecture). */
    protected JsonNode editor(TestHttpClient browser, int year) {
        return getJson(browser, TRANSPARENCY + "/" + year);
    }

    /** Enregistre le brouillon modifié par {@code change} (corps JSON du brouillon actuel). */
    protected TestHttpClient.Reply saveDraft(
            TestHttpClient admin,
            int year,
            java.util.function.Consumer<tools.jackson.databind.node.ObjectNode> change) {
        var draft = (tools.jackson.databind.node.ObjectNode) editor(admin, year).get("draft");
        change.accept(draft);
        return admin.put(TRANSPARENCY + "/" + year, draft.toString());
    }

    /** Dernier exercice clôturé : le seul publiable avec les précédents (SPEC 015.2, FR-003). */
    protected static int closedYear() {
        return currentYear().start() - 1;
    }

    protected static String closedLabel() {
        return new FiscalYear(closedYear()).label();
    }

    /** Jour {@code n} du dernier exercice clôturé. */
    protected static LocalDate closedDay(int n) {
        return new FiscalYear(closedYear()).firstDay().plusDays(n);
    }

    /** Publie ce que l'éditeur affiche maintenant. */
    protected TestHttpClient.Reply publish(TestHttpClient admin, int year) {
        return publish(admin, year, editor(admin, year));
    }

    /** Publie ce que l'éditeur affichait dans {@code seen}. */
    protected TestHttpClient.Reply publish(TestHttpClient admin, int year, JsonNode seen) {
        return admin.post(TRANSPARENCY + "/" + year + "/publish", publication(seen));
    }

    protected static String publication(JsonNode seen) {
        return "{\"version\":" + seen.get("draft").get("version").asInt() + ",\"figuresToken\":\""
                + seen.get("figuresToken").asString() + "\"}";
    }

    protected TestHttpClient.Reply unpublish(TestHttpClient admin, int year) {
        int version = editor(admin, year).get("draft").get("version").asInt();
        return admin.post(TRANSPARENCY + "/" + year + "/unpublish", "{\"version\":" + version + "}");
    }

    /** Textes arabes et intitulés arabes des groupes remplis : la synthèse devient publiable en arabe. */
    protected static void completeArabic(tools.jackson.databind.node.ObjectNode draft) {
        var ar = (tools.jackson.databind.node.ObjectNode) draft.get("texts").get("ar");
        ar.put("intro", "نص المقدمة {exercice}");
        ar.put("directShare", "من النفقات ذهبت مباشرة إلى التلاميذ");
        ar.put("remaining", "ما زالت متاحة");
        ar.put("remainingNone", "لا يتبقى أي مبلغ");
        for (var group : draft.get("expenseGroups")) {
            ((tools.jackson.databind.node.ObjectNode) group).put("labelAr", "مجموعة");
        }
    }
}
