package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;

/** SPEC 015.1, US3 : rattacher plusieurs opérations depuis la fiche, toutes ou aucune (FR-008, FR-009). */
class GrantAllocationTests extends ReportsIntegrationTest {

    @Autowired
    private PlatformTransactionManager transactions;

    private TestHttpClient admin;
    private UUID cash;
    private String grantId;

    @BeforeEach
    void openGrant() {
        admin = openSession("ADMIN").browser();
        cash = account(admin, "Banque", "BANK", 100_000);
        grantId = grant(treasurer(), "Bailleur X", 500_000).get("id").asString();
    }

    private JsonNode choices(String query) {
        return getJson(treasurer(), GRANTS + "/" + grantId + "/allocatable" + query);
    }

    private static List<String> ids(JsonNode choices) {
        var ids = new ArrayList<String>();
        choices.get("items").forEach(item -> ids.add(item.get("id").asString()));
        return ids;
    }

    private TestHttpClient.Reply attach(TestHttpClient browser, List<UUID> ids) {
        return browser.post(GRANTS + "/" + grantId + "/allocations", body(Map.of("transactionIds", ids)));
    }

    private int allocated() {
        return jdbc.queryForObject(
                "select count(*) from transaction_allocation where grant_id is not null", Integer.class);
    }

    private Map<String, Object> row(UUID transaction) {
        return jdbc.queryForMap(
                "select t.*, (select r.id from cash_receipt r where r.transaction_id = t.id) as receipt"
                        + " from cash_transaction t where t.id = ?",
                transaction);
    }

    /** Recettes validées insérées directement, pour les grands nombres. */
    private List<UUID> manyIncomes(int count) {
        var author = jdbc.queryForObject("select id from users where role = 'ADMIN' limit 1", UUID.class);
        return Stream.generate(UUID::randomUUID)
                .limit(count)
                .peek(id -> jdbc.update(
                        "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id,"
                                + " label, status, created_by, created_at)"
                                + " values (?, 'INCOME', ?, 10, ?, ?, 'Versement', 'VALIDATED', ?, now())",
                        id,
                        day(1),
                        cash,
                        DONATION,
                        author))
                .toList();
    }

    @Test
    @DisplayName("US3-1 : d'abord la période, puis toutes les dates ; recherche par libellé et filtre par type")
    void choicesFollowPeriodSearchAndType() {
        var income = incomeOn(admin, cash, day(1), 5_000, DONATION);
        var expense = pendingExpenseOn(treasurer(), cash, day(2), 700, COURSES);
        var outside = currentYear().firstDay().minusDays(10);
        var older = id(record(
                admin,
                with(
                        with(income(cash, 900, "Élèves aidés à 100%"), "date", outside.toString()),
                        "categoryId",
                        DONATION)));

        var inPeriod = choices("");
        assertThat(inPeriod.get("total").asInt()).isEqualTo(2);
        // Les plus récentes d'abord.
        assertThat(ids(inPeriod)).containsExactly(expense.toString(), income.toString());
        var first = inPeriod.get("items").get(0);
        assertThat(first.get("type").asString()).isEqualTo("EXPENSE");
        assertThat(first.get("status").asString()).isEqualTo("PENDING");
        assertThat(first.get("category").asString()).isEqualTo("Cours et fournitures");
        assertThat(first.get("amount").asLong()).isEqualTo(700);
        assertThat(first.get("outsidePeriod").asBoolean()).isFalse();

        var all = choices("?allDates=true");
        assertThat(ids(all)).containsExactly(expense.toString(), income.toString(), older.toString());
        assertThat(all.get("items").get(2).get("outsidePeriod").asBoolean()).isTrue();

        assertThat(ids(choices("?type=INCOME"))).containsExactly(income.toString());
        assertThat(ids(choices("?type=EXPENSE&allDates=true"))).containsExactly(expense.toString());
        assertThat(ids(choices("?allDates=true&q=eleves"))).containsExactly(older.toString());
        // « % » et « _ » sont cherchés tels quels.
        assertThat(ids(choices("?allDates=true&q=100%25"))).containsExactly(older.toString());
        assertThat(ids(choices("?allDates=true&q=_"))).isEmpty();
        expected(treasurer().get(GRANTS + "/" + grantId + "/allocatable?type=TRANSFER"), HttpStatus.BAD_REQUEST);
        expected(treasurer().get(GRANTS + "/" + UUID.randomUUID() + "/allocatable"), HttpStatus.NOT_FOUND);
    }

    @Test
    @DisplayName("FR-009 : transfert, contre-passation, rejetée, annulée et déjà rattachée ne sont pas proposés")
    void unallocatableTransactionsAreNotOffered() {
        var other = account(admin, "Espèces", "CASH", 0);
        id(record(admin, with(transfer(cash, other, 100), "date", day(1).toString())));
        cancel(admin, incomeOn(admin, cash, day(1), 500, DONATION));
        reject(pendingExpenseOn(treasurer(), cash, day(1), 300, COURSES));
        var elsewhere = grant(treasurer(), "Bailleur Y", 1_000).get("id").asString();
        expected(allocate(treasurer(), incomeOn(admin, cash, day(1), 800, DONATION), elsewhere, null), HttpStatus.OK);
        assertThat(choices("?allDates=true").get("total").asInt()).isZero();
        assertThat(choices("?allDates=true").get("items")).isEmpty();
    }

    private void reject(UUID expense) {
        expected(
                admin.post(
                        BASE + "/transactions/" + expense + "/reject",
                        versioned(expense, body(Map.of("reason", "Refus d'essai")))),
                HttpStatus.OK);
    }

    @Test
    @DisplayName("US3-1 : 100 opérations proposées au plus, avec le total trouvé")
    void choicesAreLimitedToOneHundred() {
        manyIncomes(101);
        var choices = choices("");
        assertThat(choices.get("total").asInt()).isEqualTo(101);
        assertThat(choices.get("items")).hasSize(100);
    }

    @Test
    @DisplayName("US3-2 : une recette et deux dépenses en une fois ; fiche à jour, traces, opérations inchangées")
    void aBatchIsAllocatedTracedAndLeavesTransactionsUntouched() {
        var income = incomeOn(admin, cash, day(1), 250_000, DONATION);
        var expense = expenseOn(admin, cash, day(2), 80_000, COURSES);
        var outside = expenseOn(admin, cash, currentYear().firstDay().minusDays(3), 1_000, TRANSPORT);
        var action = action();
        expected(allocate(treasurer(), expense, null, action), HttpStatus.OK);
        var ids = List.of(income, expense, outside);
        var before = ids.stream().map(this::row).toList();

        var report = json(expected(attach(treasurer(), ids), HttpStatus.OK));

        assertThat(report.get("grant").get("received").asLong()).isEqualTo(250_000);
        assertThat(report.get("grant").get("spent").asLong()).isEqualTo(81_000);
        assertThat(report.get("transactions")).hasSize(3);
        assertThat(report).isEqualTo(getJson(treasurer(), GRANTS + "/" + grantId + "/report"));
        assertThat(ids.stream().map(this::row).toList()).isEqualTo(before);
        for (var id : ids) {
            var history = getJson(treasurer(), ALLOCATIONS + "/" + id).get("history");
            assertThat(history.get(0).get("grantAfter").asString()).isEqualTo(grantId);
        }
        // L'action déjà liée est conservée.
        assertThat(getJson(treasurer(), ALLOCATIONS + "/" + expense)
                        .get("actionId")
                        .asString())
                .isEqualTo(action.toString());
        // Une trace par rattachement, plus celle de l'action.
        assertThat(journal("cash.transaction.allocated")).hasSize(4);
    }

    /** Action du site, créée par l'API. */
    private UUID action() {
        var created = admin.post(
                "/api/admin/actions",
                "{\"version\":0,\"date\":\"2026-01-15\",\"schoolYear\":2025,\"title\":{\"fr\":\"Cours du soir\",\"ar\":null},\"featured\":false,\"results\":[]}");
        assertThat(created.status()).as(created.body()).isEqualTo(201);
        return id(json(created));
    }

    @Test
    @DisplayName("US3-3 : une seule opération devenue non rattachable, aucune n'est rattachée et elle est nommée")
    void oneRefusedTransactionCancelsTheWholeBatch() {
        var valid = incomeOn(admin, cash, day(1), 100, DONATION);
        var cancelled = incomeOn(admin, cash, day(2), 200, DONATION);
        var reversal = cancel(admin, cancelled);
        var rejected = pendingExpenseOn(treasurer(), cash, day(3), 300, COURSES);
        reject(rejected);
        var transfer = id(record(
                admin, with(transfer(cash, account(admin, "Espèces", "CASH", 0), 100), "date", day(1).toString())));
        for (var refused : List.of(cancelled, reversal, rejected, transfer)) {
            var problem =
                    json(expected(attach(treasurer(), List.of(valid, refused)), HttpStatus.UNPROCESSABLE_CONTENT));
            assertThat(problem.get("code").asString()).isEqualTo("NOT_ALLOCATABLE");
            assertThat(problem.get("transactionId").asString()).isEqualTo(refused.toString());
            assertThat(problem.get("detail").asString())
                    .contains((String) row(refused).get("label"));
        }
        var unknown = UUID.randomUUID();
        var missing = json(expected(attach(treasurer(), List.of(valid, unknown)), HttpStatus.UNPROCESSABLE_CONTENT));
        assertThat(missing.get("code").asString()).isEqualTo("NOT_ALLOCATABLE");
        assertThat(missing.get("transactionId").asString()).isEqualTo(unknown.toString());

        var taken = incomeOn(admin, cash, day(4), 400, DONATION);
        var elsewhere = grant(treasurer(), "Bailleur Y", 1_000).get("id").asString();
        expected(allocate(treasurer(), taken, elsewhere, null), HttpStatus.OK);
        var problem = json(expected(attach(treasurer(), List.of(valid, taken)), HttpStatus.CONFLICT));
        assertThat(problem.get("code").asString()).isEqualTo("ALREADY_ALLOCATED");
        assertThat(problem.get("transactionId").asString()).isEqualTo(taken.toString());
        assertThat(problem.get("detail").asString())
                .contains((String) row(taken).get("label"));

        assertThat(allocated()).isEqualTo(1);
        assertThat(getJson(treasurer(), GRANTS + "/" + grantId)
                        .get("allocationCount")
                        .asInt())
                .isZero();
        assertThat(journal("cash.transaction.allocated")).hasSize(1);
    }

    @Test
    @DisplayName("FR-008 : de 1 à 100 opérations par lot")
    void batchSizeIsLimited() {
        var many = manyIncomes(101);
        for (var body : List.of("{}", "{\"transactionIds\":[]}", body(Map.of("transactionIds", many)))) {
            var refused = json(expected(
                    treasurer().post(GRANTS + "/" + grantId + "/allocations", body), HttpStatus.UNPROCESSABLE_CONTENT));
            assertThat(refused.get("errors").get(0).get("field").asString()).isEqualTo("transactionIds");
        }
        assertThat(allocated()).isZero();
        expected(attach(treasurer(), many.subList(0, 100)), HttpStatus.OK);
        assertThat(allocated()).isEqualTo(100);
    }

    @Test
    @DisplayName("US3-4 : subvention clôturée, rien n'est proposé ni rattaché ; l'existant est gardé")
    void closedGrantAcceptsNothing() {
        var kept = incomeOn(admin, cash, day(1), 100, DONATION);
        expected(attach(treasurer(), List.of(kept)), HttpStatus.OK);
        var refused = incomeOn(admin, cash, day(2), 200, DONATION);
        changeStatus(treasurer(), grantId, "CLOSED");

        assertThat(choices("?allDates=true").get("items")).isEmpty();
        var problem = json(expected(attach(treasurer(), List.of(refused)), HttpStatus.UNPROCESSABLE_CONTENT));
        assertThat(problem.get("code").asString()).isEqualTo("GRANT_CLOSED");
        assertThat(allocated()).isEqualTo(1);
        expected(
                treasurer()
                        .post(
                                GRANTS + "/" + UUID.randomUUID() + "/allocations",
                                body(Map.of("transactionIds", List.of(refused)))),
                HttpStatus.NOT_FOUND);
    }

    @Test
    @DisplayName("R-03 : une clôture en cours d'écriture fait attendre le lot, qui la voit et n'écrit rien")
    void batchWaitsForASimultaneousClosing() throws Exception {
        var income = incomeOn(admin, cash, LocalDate.now(), 100, DONATION);
        var browser = treasurer();
        try (var pool = Executors.newSingleThreadExecutor()) {
            var reply = new TransactionTemplate(transactions).execute(status -> {
                jdbc.update("update grant_funding set status = 'CLOSED' where id = ?::uuid", grantId);
                var pending = pool.submit(() -> attach(browser, List.of(income)));
                awaitBlockedQuery();
                assertThat(pending.isDone()).isFalse();
                return pending;
            });
            var problem = json(expected(reply.get(20, TimeUnit.SECONDS), HttpStatus.UNPROCESSABLE_CONTENT));
            assertThat(problem.get("code").asString()).isEqualTo("GRANT_CLOSED");
        }
        assertThat(allocated()).isZero();
    }

    /** Attend qu'une autre connexion soit bloquée par un verrou. */
    private void awaitBlockedQuery() {
        for (int i = 0; i < 100; i++) {
            if (jdbc.queryForObject("select count(*) from pg_locks where not granted", Integer.class) > 0) {
                return;
            }
            try {
                Thread.sleep(50);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException(e);
            }
        }
        throw new AssertionError("Aucune requête en attente d'un verrou");
    }

    @Test
    @DisplayName("US3-3 : deux lots simultanés sur la même opération, un seul passe et l'autre la nomme")
    void theSameTransactionIsNeverAllocatedTwice() throws Exception {
        var other = grant(treasurer(), "Bailleur Y", 1_000).get("id").asString();
        var second = openSession("TREASURER").browser();
        var first = treasurer();
        try (var pool = Executors.newFixedThreadPool(2)) {
            for (int round = 0; round < 5; round++) {
                var income = incomeOn(admin, cash, day(1), 100 + round, DONATION);
                var a = pool.submit(() -> attach(first, List.of(income)));
                var b = pool.submit(() -> second.post(
                        GRANTS + "/" + other + "/allocations", body(Map.of("transactionIds", List.of(income)))));
                var replies = List.of(a.get(), b.get());
                assertThat(replies).extracting(TestHttpClient.Reply::status).containsExactlyInAnyOrder(200, 409);
                var refused = replies.stream()
                        .filter(r -> r.status() == 409)
                        .findFirst()
                        .orElseThrow();
                assertThat(json(refused).get("code").asString()).isEqualTo("ALREADY_ALLOCATED");
                assertThat(json(refused).get("transactionId").asString()).isEqualTo(income.toString());
            }
        }
    }
}
