package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 011.2, US3 : validation de plusieurs dépenses (FR-007). */
class BulkValidationTests extends CashBookIntegrationTest {

    private static final String BULK = BASE + "/transactions/bulk-validation";

    private static JsonNode preview(TestHttpClient browser, List<UUID> ids) {
        return json(expected(browser.post(BULK + "/preview", body(Map.of("ids", ids))), HttpStatus.OK));
    }

    private static String items(JsonNode preview) {
        return "{\"items\":" + preview.get("items") + "}";
    }

    private static int skipped(JsonNode node, String reason) {
        return node.get("skipped").get(reason).asInt();
    }

    private String status(UUID id) {
        return jdbc.queryForObject("select status from cash_transaction where id = ?", String.class, id);
    }

    private long validations() {
        return auditActions().stream()
                .filter("cash.transaction.validated"::equals)
                .count();
    }

    @Test
    @DisplayName("Seules les dépenses à valider d'une autre personne sont validées")
    void validatesOnlyEligibleExpenses() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        var first = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));
        var second = id(record(treasurer, expense(cash, 500, "Taxi", receipt(treasurer))));
        var own = id(record(admin, expense(cash, 700, "Craies", receipt(admin))));
        var income = id(record(treasurer, income(cash, 100, "Don")));

        var preview = preview(admin, List.of(first, second, own, income));
        assertThat(preview.get("items")).hasSize(2);
        assertThat(preview.get("total").asLong()).isEqualTo(2000);
        assertThat(skipped(preview, "own")).isEqualTo(1);
        assertThat(skipped(preview, "notPending")).isEqualTo(1);
        assertThat(status(first)).isEqualTo("PENDING"); // l'aperçu n'écrit rien
        assertThat(validations()).isZero();

        var result = json(expected(admin.post(BULK, items(preview)), HttpStatus.OK));
        assertThat(result.get("validated").asInt()).isEqualTo(2);
        assertThat(List.of(status(first), status(second), status(own)))
                .containsExactly("VALIDATED", "VALIDATED", "PENDING");
        assertThat(balance(admin, cash)).isEqualTo(8100);
        assertThat(validations()).isEqualTo(2);
    }

    @Test
    @DisplayName("Un écart de caisse, excédent ou manque, demande une décision individuelle")
    void countGapsAreLeftOut() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var surplus = account(treasurer, "Coffre", "CASH", 1000);
        var shortage = account(treasurer, "Buvette", "CASH", 1000);
        var books = id(record(treasurer, expense(surplus, 800, "Cahiers", receipt(treasurer))));
        for (var counted : Map.of(surplus, 1400, shortage, 700).entrySet()) {
            expected(
                    treasurer.post(
                            BASE + "/counts",
                            body(Map.of(
                                    "accountId",
                                    counted.getKey(),
                                    "countedAmount",
                                    counted.getValue(),
                                    "theoreticalBalance",
                                    1000))),
                    HttpStatus.CREATED);
        }
        var all = jdbc.queryForList("select id from cash_transaction", UUID.class);

        var preview = preview(admin, all);
        assertThat(preview.get("items")).hasSize(1);
        assertThat(preview.get("items").get(0).get("id").asString()).isEqualTo(books.toString());
        assertThat(preview.get("total").asLong()).isEqualTo(800);
        assertThat(skipped(preview, "countGap")).isEqualTo(2);

        var direct = all.stream()
                .map(id -> "{\"id\":\"" + id + "\",\"version\":0}")
                .collect(java.util.stream.Collectors.joining(",", "{\"items\":[", "]}"));
        var result = json(expected(admin.post(BULK, direct), HttpStatus.OK));
        assertThat(result.get("validated").asInt()).isEqualTo(1);
        assertThat(skipped(result, "countGap")).isEqualTo(2);
    }

    @Test
    @DisplayName("Deux validations simultanées ne rendent pas le solde négatif")
    void simultaneousValidationsShareTheBalance() {
        var treasurer = openSession("TREASURER").browser();
        var admins =
                List.of(openSession("ADMIN").browser(), openSession("ADMIN").browser());
        var cash = account(treasurer, "Coffre", "CASH", 1000);
        var bodies = List.of(800, 700).stream()
                .map(amount -> id(record(treasurer, expense(cash, amount, "Achat " + amount, receipt(treasurer)))))
                .map(id -> items(preview(admins.get(0), List.of(id))))
                .toList();
        var replies = java.util.stream.IntStream.range(0, 2)
                .mapToObj(i -> java.util.concurrent.CompletableFuture.supplyAsync(() ->
                        json(expected(admins.get(i).post(BULK, bodies.get(i)), HttpStatus.OK))))
                .toList();
        assertThat(replies.stream()
                        .mapToInt(r -> r.join().get("validated").asInt())
                        .sum())
                .isEqualTo(1);
        assertThat(balance(treasurer, cash)).isPositive();
    }

    @Test
    @DisplayName("Le serveur revérifie : ses propres dépenses ne passent pas, même envoyées directement")
    void ownExpenseIsNeverValidated() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Coffre", "CASH", 10000);
        var own = id(record(admin, expense(cash, 700, "Craies", receipt(admin))));

        var result =
                json(expected(admin.post(BULK, "{\"items\":[{\"id\":\"" + own + "\",\"version\":0}]}"), HttpStatus.OK));
        assertThat(result.get("validated").asInt()).isZero();
        assertThat(skipped(result, "own")).isEqualTo(1);
        assertThat(status(own)).isEqualTo("PENDING");
    }

    @Test
    @DisplayName("Le solde diminue au fur et à mesure : la plus ancienne passe, la suivante est écartée")
    void balanceDecreasesAlongTheWay() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Coffre", "CASH", 1000);
        var recent = id(record(treasurer, expense(cash, 800, "Récente", receipt(treasurer))));
        var old = id(record(
                treasurer,
                with(
                        expense(cash, 700, "Ancienne", receipt(treasurer)),
                        "date",
                        LocalDate.now().minusDays(5).toString())));

        var preview = preview(admin, List.of(recent, old));
        assertThat(preview.get("items")).hasSize(1);
        assertThat(skipped(preview, "negativeBalance")).isEqualTo(1);
        expected(admin.post(BULK, items(preview)), HttpStatus.OK);
        assertThat(status(old)).isEqualTo("VALIDATED");
        assertThat(status(recent)).isEqualTo("PENDING");
    }

    @Test
    @DisplayName("Une dépense modifiée depuis l'aperçu est écartée et comptée")
    void changedExpenseIsSkipped() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        var receipt = receipt(treasurer);
        var fields = expense(cash, 1500, "Cahiers", receipt);
        var changed = id(record(treasurer, fields));
        var kept = id(record(treasurer, expense(cash, 500, "Taxi", receipt(treasurer))));
        var preview = preview(admin, List.of(changed, kept));

        expected(
                treasurer.put(
                        BASE + "/transactions/" + changed, versioned(changed, body(with(fields, "amount", 9000)))),
                HttpStatus.OK);
        var result = json(expected(admin.post(BULK, items(preview)), HttpStatus.OK));
        assertThat(result.get("validated").asInt()).isEqualTo(1);
        assertThat(skipped(result, "changed")).isEqualTo(1);
        assertThat(status(changed)).isEqualTo("PENDING");
    }

    @Test
    @DisplayName("La sélection se limite aux lignes du résultat filtré")
    void selectionIsLimitedToTheFilter() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        var books = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));
        var taxi = id(record(treasurer, expense(cash, 500, "Taxi", receipt(treasurer))));

        var request = new LinkedHashMap<String, Object>();
        request.put("filter", Map.of("q", "taxi"));
        request.put("ids", List.of(books, taxi));
        var preview = json(expected(admin.post(BULK + "/preview", body(request)), HttpStatus.OK));
        assertThat(preview.get("items")).hasSize(1);
        assertThat(preview.get("items").get(0).get("id").asString()).isEqualTo(taxi.toString());
    }

    @Test
    @DisplayName("1 à 500 lignes : vide refusée, au-delà 422")
    void sizeIsLimited() {
        var admin = openSession("ADMIN").browser();
        expected(admin.post(BULK, "{\"items\":[]}"), HttpStatus.BAD_REQUEST);
        expected(admin.post(BULK, "{}"), HttpStatus.BAD_REQUEST);
        expected(admin.post(BULK + "/preview", "{\"ids\":[]}"), HttpStatus.BAD_REQUEST);
        expected(admin.post(BULK, "{\"items\":[{\"id\":\"" + UUID.randomUUID() + "\"}]}"), HttpStatus.BAD_REQUEST);
        expected(admin.post(BULK + "/preview", "{\"ids\":[null]}"), HttpStatus.BAD_REQUEST);
        var tooLong = Map.of("filter", Map.of("q", "a".repeat(101)), "ids", List.of(UUID.randomUUID()));
        expected(admin.post(BULK + "/preview", body(tooLong)), HttpStatus.BAD_REQUEST);
        var item = "{\"id\":\"" + UUID.randomUUID() + "\",\"version\":0}";
        expected(
                admin.post(BULK, "{\"items\":[" + String.join(",", Collections.nCopies(501, item)) + "]}"),
                HttpStatus.UNPROCESSABLE_CONTENT);
    }

    @Test
    @DisplayName("Une écriture qui échoue annule tout : aucune validation partielle")
    void failureRollsEverythingBack() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        var first = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));
        var second = id(record(treasurer, expense(cash, 500, "Taxi", receipt(treasurer))));
        var preview = preview(admin, List.of(first, second));
        // La seconde écriture ne touche aucune ligne, comme si une autre personne venait de décider.
        jdbc.execute(
                "create function test_lost_update() returns trigger language plpgsql as $$ begin return null; end $$");
        jdbc.execute("create trigger test_lost_update before update on cash_transaction for each row"
                + " when (old.id = '" + second + "') execute function test_lost_update()");
        try {
            expected(admin.post(BULK, items(preview)), HttpStatus.CONFLICT);
        } finally {
            jdbc.execute("drop trigger test_lost_update on cash_transaction");
            jdbc.execute("drop function test_lost_update()");
        }
        assertThat(List.of(status(first), status(second))).containsExactly("PENDING", "PENDING");
        assertThat(validations()).isZero();
    }
}
