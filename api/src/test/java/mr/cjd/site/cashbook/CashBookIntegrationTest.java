package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.auth.TestHttpClient;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Base des tests de la caisse (SPEC 013) : sessions par rôle, comptes et opérations par l'API. */
public abstract class CashBookIntegrationTest extends AuthIntegrationTest {

    protected static final JsonMapper JSON = JsonMapper.builder().build();
    protected static final String BASE = "/api/admin/cashbook";
    protected static final UUID DONATION = UUID.fromString("00000000-0000-7013-8000-000000000001");
    protected static final UUID DUE = UUID.fromString("00000000-0000-7013-8000-000000000002");
    protected static final UUID OTHER_INCOME = UUID.fromString("00000000-0000-7013-8000-000000000004");
    protected static final UUID OTHER_EXPENSE = UUID.fromString("00000000-0000-7013-8000-000000000005");

    protected static JsonNode json(TestHttpClient.Reply response) {
        return JSON.readTree(response.body());
    }

    protected static TestHttpClient.Reply expected(TestHttpClient.Reply response, HttpStatus status) {
        assertThat(response.status()).as(response.body()).isEqualTo(status.value());
        return response;
    }

    protected static String body(Map<String, ?> fields) {
        return JSON.writeValueAsString(fields);
    }

    protected UUID account(TestHttpClient browser, String name, String type, long opening) {
        var response = expected(
                browser.post(BASE + "/accounts", body(Map.of("name", name, "type", type, "openingBalance", opening))),
                HttpStatus.CREATED);
        return UUID.fromString(json(response).get("id").asString());
    }

    protected long balance(TestHttpClient browser, UUID account) {
        var list =
                json(expected(browser.get(BASE + "/accounts"), HttpStatus.OK)).get("accounts");
        for (var node : list) {
            if (node.get("id").asString().equals(account.toString())) {
                return node.get("balance").asLong();
            }
        }
        throw new AssertionError("Compte absent : " + account);
    }

    protected long total(TestHttpClient browser) {
        return json(expected(browser.get(BASE + "/accounts"), HttpStatus.OK))
                .get("total")
                .asLong();
    }

    /** Une petite photo JPEG valide. */
    protected static byte[] jpeg() {
        try {
            var image = new java.awt.image.BufferedImage(40, 30, java.awt.image.BufferedImage.TYPE_INT_RGB);
            var out = new java.io.ByteArrayOutputStream();
            javax.imageio.ImageIO.write(image, "jpg", out);
            return out.toByteArray();
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }

    protected static byte[] pdf() {
        return "%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n"
                .getBytes(java.nio.charset.StandardCharsets.US_ASCII);
    }

    protected UUID receipt(TestHttpClient browser) {
        var response = expected(
                browser.postFile(BASE + "/receipts", "file", "recu.jpg", "image/jpeg", jpeg()), HttpStatus.CREATED);
        return UUID.fromString(json(response).get("id").asString());
    }

    /** Hier, sauf le 1er du mois : l’opération reste dans le mois en cours, que les soldes du mois attendent. */
    private static java.time.LocalDate recentDate() {
        var today = java.time.LocalDate.now();
        return today.getDayOfMonth() == 1 ? today : today.minusDays(1);
    }

    protected static Map<String, Object> income(UUID account, long amount, String label) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("type", "INCOME");
        fields.put("date", recentDate().toString());
        fields.put("amount", amount);
        fields.put("accountId", account);
        fields.put("categoryId", DONATION);
        fields.put("label", label);
        return fields;
    }

    protected static Map<String, Object> expense(UUID account, long amount, String label, UUID receipt) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("type", "EXPENSE");
        fields.put("date", recentDate().toString());
        fields.put("amount", amount);
        fields.put("accountId", account);
        fields.put("categoryId", OTHER_EXPENSE);
        fields.put("label", label);
        fields.put("payee", "Librairie de test");
        if (receipt != null) {
            fields.put("receiptId", receipt);
        }
        return fields;
    }

    protected static Map<String, Object> transfer(UUID from, UUID to, long amount) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("type", "TRANSFER");
        fields.put("date", recentDate().toString());
        fields.put("amount", amount);
        fields.put("accountId", from);
        fields.put("targetAccountId", to);
        fields.put("label", "Dépôt à la banque");
        return fields;
    }

    protected static Map<String, Object> with(Map<String, Object> fields, String key, Object value) {
        var copy = new LinkedHashMap<>(fields);
        copy.put(key, value);
        return copy;
    }

    protected JsonNode record(TestHttpClient browser, Map<String, Object> fields) {
        return json(expected(browser.post(BASE + "/transactions", body(fields)), HttpStatus.CREATED));
    }

    protected static UUID id(JsonNode node) {
        return UUID.fromString(node.get("id").asString());
    }

    protected List<String> auditActions() {
        return jdbc.queryForList("select action from audit_log order by id", String.class);
    }

    /** Ajoute au corps JSON la version actuelle de l'opération (obligatoire pour décider ou modifier). */
    protected String versioned(Object transactionId, String json) {
        var versions = jdbc.queryForList(
                "select version from cash_transaction where id = ?::uuid", Integer.class, transactionId.toString());
        if (versions.isEmpty()) {
            return json;
        }
        var version = "\"version\":" + versions.getFirst();
        var body = json.strip();
        return body.equals("{}") ? "{" + version + "}" : "{" + version + "," + body.substring(1);
    }

    /** Beaucoup de recettes validées d'un coup, directement en base : volumes et plafonds. */
    protected void manyIncomes(UUID account, UUID author, int count) {
        jdbc.update("""
                insert into cash_transaction
                    (id, type, transaction_date, amount, account_id, category_id, label, payee, status, created_by,
                     created_at, version)
                select gen_random_uuid(), 'INCOME', current_date - (n % 300), 100 + n % 7, ?, ?,
                       'Cotisation élève ' || n, 'Donateur ' || (n % 50), 'VALIDATED', ?, now(), 0
                from generate_series(1, ?) as n
                """, account, DONATION, author, count);
    }

    protected static List<String> labels(JsonNode page) {
        return page.get("items")
                .valueStream()
                .map(n -> n.get("label").asString())
                .toList();
    }
}
