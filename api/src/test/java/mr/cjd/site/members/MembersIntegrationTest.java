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
public abstract class MembersIntegrationTest extends CashBookIntegrationTest {

    protected static final String MEMBERS = "/api/admin/members";
    protected static final String DUES = "/api/admin/dues";
    // Aucun « 000 » dans les numéros produits : la recherche par numéro de membre (« 0007 ») ne doit pas les trouver,
    // quel que soit le nombre de tests déjà exécutés dans la JVM.
    private static int phoneCounter = 41111111;

    protected static int currentYear() {
        return FiscalYear.of(LocalDate.now()).start();
    }

    protected static synchronized String nextPhone() {
        return String.valueOf(++phoneCounter);
    }

    protected static Map<String, Object> memberFields(String name, String phone) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("name", name);
        fields.put("phone", phone);
        // Inscrit depuis longtemps : les exercices passés comptent leurs douze mois ; catégorie fixée pour que le
        // barème
        // donne un montant (SPEC 022).
        fields.put("joinedOn", LocalDate.now().minusYears(3).toString());
        fields.put("category", "ACTIVE_MEMBER");
        return fields;
    }

    protected UUID member(TestHttpClient browser, String name) {
        return id(json(expected(browser.post(MEMBERS, body(memberFields(name, nextPhone()))), HttpStatus.CREATED)));
    }

    protected JsonNode memberDetail(TestHttpClient browser, UUID id) {
        return json(expected(browser.get(MEMBERS + "/" + id), HttpStatus.OK));
    }

    /** Modifie la fiche : les champs actuels, remplacés ou complétés par {@code changes} (valeur nulle comprise). */
    protected TestHttpClient.Reply editMember(TestHttpClient browser, UUID id, Map<String, ?> changes) {
        var current = memberDetail(browser, id);
        var fields = new LinkedHashMap<String, Object>();
        for (var name : new String[] {"name", "phone", "email", "joinedOn", "notes", "category"}) {
            var value = current.get(name);
            fields.put(name, value == null || value.isNull() ? null : value.asString());
        }
        fields.put("version", current.get("version").asInt());
        fields.putAll(changes);
        return browser.patch(MEMBERS + "/" + id, body(fields));
    }

    /** Exempte un membre à partir de l'exercice courant (SPEC 022, US4). */
    protected void exempt(TestHttpClient browser, UUID id) {
        expected(editMember(browser, id, Map.of("exemption", Map.of("reason", "Décision du bureau"))), HttpStatus.OK);
    }

    /** Exercice précédent : ses douze mois sont échus, ce qui rend les statuts indépendants de la date du jour. */
    protected static int pastYear() {
        return currentYear() - 1;
    }

    /** Barème d'un exercice, même montant pour les quatre catégories, délai par défaut (30 jours). */
    protected void scale(TestHttpClient admin, int year, long monthly) {
        scale(
                admin,
                year,
                Map.of("ACTIVE_MEMBER", monthly, "STUDENT", monthly, "BOARD", monthly, "SUPPORTER", monthly));
    }

    /** Barème d'un exercice avec un montant par catégorie. */
    protected JsonNode scale(TestHttpClient admin, int year, Map<String, ?> amounts) {
        return json(expected(
                admin.put(DUES + "/scales/" + year, body(scaleFields(amounts, scaleVersion(admin, year)))),
                HttpStatus.OK));
    }

    protected static Map<String, Object> scaleFields(Map<String, ?> amounts, Integer version) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("amounts", amounts);
        fields.put("version", version);
        return fields;
    }

    /** Version du barème, nulle s'il n'existe pas encore. */
    protected Integer scaleVersion(TestHttpClient browser, int year) {
        var version = json(expected(browser.get(DUES + "/scales/" + year), HttpStatus.OK))
                .get("version");
        return version == null || version.isNull() ? null : version.asInt();
    }

    protected UUID member(TestHttpClient browser, String name, String category) {
        var fields = memberFields(name, nextPhone());
        fields.put("category", category);
        return id(json(expected(browser.post(MEMBERS, body(fields)), HttpStatus.CREATED)));
    }

    /** Barème mensuel de l'exercice courant. */
    protected void currentScale(TestHttpClient admin, long monthly) {
        scale(admin, currentYear(), monthly);
    }

    protected static Map<String, Object> payment(UUID account, long amount) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("amount", amount);
        fields.put("paidOn", LocalDate.now().toString());
        fields.put("accountId", account);
        return fields;
    }

    /**
     * Encaisse comme l'écran : sans mois précisés, les premiers mois non soldés que le montant atteint, et le dû affiché
     * pour ces mois.
     */
    protected TestHttpClient.Reply pay(TestHttpClient browser, UUID member, int year, Map<String, Object> fields) {
        var sent = new LinkedHashMap<>(fields);
        if (!sent.containsKey("months")) {
            var months = new java.util.ArrayList<Integer>();
            long covered = 0;
            var states = dueLine(browser, member, year).get("months");
            for (int i = 0; i < states.size() && covered < ((Number) sent.get("amount")).longValue(); i++) {
                long remaining = states.get(i).get("remaining").asLong();
                if (remaining > 0) {
                    months.add(i);
                    covered += remaining;
                }
            }
            sent.put("months", months);
            sent.put("expectedDue", covered);
        }
        return browser.post(DUES + "/" + member + "/" + year + "/payments", body(sent));
    }

    /** Encaissement de mois choisis, avec le dû affiché. */
    protected static Map<String, Object> payment(
            UUID account, long amount, long expectedDue, java.util.List<Integer> months) {
        var fields = payment(account, amount);
        fields.put("months", months);
        fields.put("expectedDue", expectedDue);
        return fields;
    }

    protected JsonNode dueLine(TestHttpClient browser, UUID member, int year) {
        return json(expected(browser.get(DUES + "/" + member + "/" + year), HttpStatus.OK));
    }

    protected JsonNode overview(TestHttpClient browser, int year) {
        return json(expected(browser.get(DUES + "?fiscalYear=" + year), HttpStatus.OK));
    }

    protected static JsonNode lineOf(JsonNode overview, UUID member) {
        for (var line : overview.get("lines")) {
            if (line.get("memberId").asString().equals(member.toString())) {
                return line;
            }
        }
        throw new AssertionError("Membre absent du suivi : " + member);
    }

    protected long dueIncomes() {
        return jdbc.queryForObject(
                "select coalesce(sum(case when t.reversal_of_id is null then t.amount else -t.amount end), 0)"
                        + " from cash_transaction t where t.category_id = ?::uuid",
                Long.class,
                DUE.toString());
    }
}
