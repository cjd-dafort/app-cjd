package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US2.2, FR-005 : rattacher sans modifier l'opération, historique, refus des transferts et contre-passations. */
class AllocationTests extends ReportsIntegrationTest {

    private Map<String, Object> row(UUID transaction) {
        return jdbc.queryForMap(
                "select amount, transaction_date, account_id, category_id, status, version, label,"
                        + " (select id from cash_receipt r where r.transaction_id = t.id) as receipt"
                        + " from cash_transaction t where id = ?",
                transaction);
    }

    @Test
    void allocatingLeavesTheTransactionUntouchedAndIsTraced() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        var expense = expenseOn(admin, cash, day(2), 4_000, COURSES);
        var before = row(expense);
        var first = grant(treasurer(), "Bailleur X", 10_000).get("id").asString();
        var second = grant(treasurer(), "Bailleur Y", 10_000).get("id").asString();

        var allocated = json(expected(allocate(treasurer(), expense, first, null), HttpStatus.OK));
        assertThat(allocated.get("grantId").asString()).isEqualTo(first);
        assertThat(row(expense)).isEqualTo(before);

        var changed = json(expected(allocate(admin, expense, second, null), HttpStatus.OK));
        assertThat(changed.get("grantId").asString()).isEqualTo(second);
        assertThat(changed.get("history")).hasSize(2);
        var last = changed.get("history").get(0);
        assertThat(last.get("grantBefore").asString()).isEqualTo(first);
        assertThat(last.get("grantAfter").asString()).isEqualTo(second);
        assertThat(last.get("changedBy").asString()).isNotBlank();

        var removed = json(expected(allocate(treasurer(), expense, null, null), HttpStatus.OK));
        assertThat(removed.get("grantId").isNull()).isTrue();
        assertThat(removed.get("version").isNull()).isTrue();
        assertThat(jdbc.queryForObject("select count(*) from transaction_allocation", Integer.class))
                .isZero();
        assertThat(removed.get("history")).hasSize(3);
        assertThat(row(expense)).isEqualTo(before);
    }

    @Test
    void transferReversalClosedGrantAndUnknownTransactionAreRefused() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 10_000);
        var bank = account(admin, "Banque", "BANK", 0);
        var grant = grant(treasurer(), "Bailleur X", 10_000);
        var id = grant.get("id").asString();
        var transfer = id(record(admin, with(transfer(cash, bank, 1_000), "date", day(1).toString())));
        expected(allocate(treasurer(), transfer, id, null), HttpStatus.UNPROCESSABLE_CONTENT);
        var reversal = cancel(admin, incomeOn(admin, cash, day(1), 500, DONATION));
        expected(allocate(treasurer(), reversal, id, null), HttpStatus.UNPROCESSABLE_CONTENT);
        expected(treasurer().get(ALLOCATIONS + "/" + UUID.randomUUID()), HttpStatus.NOT_FOUND);
        expected(
                treasurer().put(ALLOCATIONS + "/" + UUID.randomUUID(), "{\"grantId\":\"" + id + "\"}"),
                HttpStatus.NOT_FOUND);

        expected(
                treasurer()
                        .post(
                                GRANTS + "/" + id + "/close",
                                "{\"version\":" + grant.get("version").asInt() + "}"),
                HttpStatus.OK);
        var income = incomeOn(admin, cash, day(2), 700, DONATION);
        var refused = expected(allocate(treasurer(), income, id, null), HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(refused.body()).contains("clôturée");
    }

    @Test
    void staleVersionAndOptions() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        var income = incomeOn(admin, cash, day(1), 700, DONATION);
        var id = grant(treasurer(), "Bailleur X", 10_000).get("id").asString();
        expected(allocate(treasurer(), income, id, null), HttpStatus.OK);
        expected(
                treasurer().put(ALLOCATIONS + "/" + income, "{\"grantId\":null,\"actionId\":null,\"version\":7}"),
                HttpStatus.CONFLICT);
        expected(
                treasurer().put(ALLOCATIONS + "/" + income, "{\"grantId\":null,\"actionId\":null}"),
                HttpStatus.BAD_REQUEST);
        var options = getJson(treasurer(), ALLOCATIONS + "/options");
        assertThat(options.get("grants")).hasSize(1);
        assertThat(options.get("grants").get(0).get("label").asString()).startsWith("Bailleur X · ");
    }
}
