package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 015 US3.1 et 015.1 US2 : rapport d'une subvention, chiffres et numéros des justificatifs. */
class GrantReportTests extends ReportsIntegrationTest {

    private record Scenario(String grantId, UUID income, UUID expense, UUID cancelled) {}

    private Scenario scenario() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 1_000_000);
        var id = grant(treasurer(), "Bailleur X", 500_000).get("id").asString();
        var income = incomeOn(admin, cash, day(1), 250_000, DONATION);
        var expense = expenseOn(admin, cash, day(2), 80_000, COURSES);
        var cancelled = expenseOn(admin, cash, day(3), 20_000, TRANSPORT);
        for (var tx : new UUID[] {income, expense, cancelled}) {
            expected(allocate(treasurer(), tx, id, null), HttpStatus.OK);
        }
        cancel(admin, cancelled);
        return new Scenario(id, income, expense, cancelled);
    }

    @Test
    void reportListsAllocatedTransactionsWithStatusAndTotals() {
        var s = scenario();
        var report = getJson(treasurer(), GRANTS + "/" + s.grantId() + "/report");

        var grant = report.get("grant");
        assertThat(grant.get("funder").asString()).isEqualTo("Bailleur X");
        assertThat(grant.get("received").asLong()).isEqualTo(250_000);
        assertThat(grant.get("spent").asLong()).isEqualTo(80_000);
        assertThat(grant.get("remaining").asLong()).isEqualTo(170_000);
        assertThat(grant.get("toReceive").asLong()).isEqualTo(250_000);

        var lines = new ArrayList<tools.jackson.databind.JsonNode>();
        report.get("transactions").forEach(lines::add);
        assertThat(lines).hasSize(3);
        assertThat(lines.get(0).get("id").asString()).isEqualTo(s.income().toString());
        assertThat(lines.get(0).get("type").asString()).isEqualTo("INCOME");
        assertThat(lines.get(0).get("receiptReference").isNull()).isTrue();
        assertThat(lines.get(1).get("category").asString()).isEqualTo("Cours et fournitures");
        assertThat(lines.get(1).get("counted").asBoolean()).isTrue();
        assertThat(lines.get(1).get("receiptReference").asString()).matches("J-[0-9A-F]{8}");
        // Une opération annulée reste listée, « Annulée », mais ne compte pas.
        assertThat(lines.get(2).get("status").asString()).isEqualTo("CANCELLED");
        assertThat(lines.get(2).get("counted").asBoolean()).isFalse();

        var byCategory = report.get("byCategory");
        assertThat(byCategory).hasSize(1);
        assertThat(byCategory.get(0).get("label").asString()).isEqualTo("Cours et fournitures");
        assertThat(byCategory.get(0).get("amount").asLong()).isEqualTo(80_000);
        assertThat(byCategory.get(0).get("percent").asInt()).isEqualTo(100);
    }

    @Test
    @DisplayName("015.1 US2-1, US2-2 : chiffres, puis recettes et dépenses par date avec leur justificatif")
    void linesCarryTheReceiptToOpen() {
        var s = scenario();
        var report = getJson(treasurer(), GRANTS + "/" + s.grantId() + "/report");
        assertThat(report.get("grant").get("grantedAmount").asLong()).isEqualTo(500_000);
        assertThat(report.get("grant").get("spentShare").asInt()).isEqualTo(32);
        assertThat(report.get("grant").get("receivedOverrun").asLong()).isZero();
        var income = report.get("transactions").get(0);
        assertThat(income.get("receiptId").isNull()).isTrue();
        assertThat(income.get("receiptNumber").isNull()).isTrue();
        assertThat(income.get("receiptContentType").isNull()).isTrue();
        var expense = report.get("transactions").get(1);
        assertThat(expense.get("receiptNumber").asString()).isEqualTo("J-01");
        assertThat(expense.get("receiptContentType").asString()).isEqualTo("image/jpeg");
        expected(treasurer().get(BASE + "/receipts/" + expense.get("receiptId").asString()), HttpStatus.OK);
        // Annulée, la dépense garde le numéro de son justificatif.
        assertThat(report.get("transactions").get(2).get("receiptNumber").asString())
                .isEqualTo("J-02");
    }

    @Test
    @DisplayName("015.1 US2-3 : dépassement du reçu et de l'accordé, distincts ; à valider et annulées exclues")
    void overrunsAreDistinctAndOnlyCountValidatedExpenses() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 1_000_000);
        var id = grant(treasurer(), "Bailleur Y", 10_000).get("id").asString();
        // Rien reçu : 0 %, et toute dépense comptée est un dépassement.
        allocate(treasurer(), pendingExpenseOn(treasurer(), cash, day(1), 700, COURSES), id, null);
        assertFigures(id, 0, 0, 0, 0, 0);
        allocate(treasurer(), expenseOn(admin, cash, day(2), 3_000, COURSES), id, null);
        assertFigures(id, 3_000, 0, -3_000, 3_000, 0);
        allocate(treasurer(), incomeOn(admin, cash, day(2), 5_000, DONATION), id, null);
        assertFigures(id, 3_000, 60, 2_000, 0, 0);
        var cancelled = expenseOn(admin, cash, day(3), 4_000, COURSES);
        allocate(treasurer(), cancelled, id, null);
        assertFigures(id, 7_000, 140, -2_000, 2_000, 0);
        cancel(admin, cancelled);
        allocate(treasurer(), expenseOn(admin, cash, day(4), 8_000, COURSES), id, null);
        assertFigures(id, 11_000, 220, -6_000, 6_000, 1_000);
    }

    private void assertFigures(String id, long spent, int share, long remaining, long receivedOverrun, long overrun) {
        var grant = getJson(treasurer(), GRANTS + "/" + id + "/report").get("grant");
        assertThat(grant.get("spent").asLong()).isEqualTo(spent);
        assertThat(grant.get("spentShare").asInt()).isEqualTo(share);
        assertThat(grant.get("remaining").asLong()).isEqualTo(remaining);
        assertThat(grant.get("receivedOverrun").asLong()).isEqualTo(receivedOverrun);
        assertThat(grant.get("overrun").asLong()).isEqualTo(overrun);
    }

    @Test
    @DisplayName("015.1 FR-007 : J-01, J-02… par date puis enregistrement ; sans justificatif, aucun numéro")
    void receiptsAreNumberedByDateThenRecording() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 1_000_000);
        var id = grant(treasurer(), "Bailleur Y", 10_000).get("id").asString();
        var date = day(0);
        var sameDayFirst = pendingExpenseOn(treasurer(), cash, date, 100, COURSES);
        var sameDaySecond = pendingExpenseOn(treasurer(), cash, date, 200, COURSES);
        var without = pendingExpenseOn(treasurer(), cash, date.minusDays(1), 300, COURSES);
        var oldest = pendingExpenseOn(treasurer(), cash, date.minusDays(2), 400, COURSES);
        jdbc.update("update cash_receipt set transaction_id = null where transaction_id = ?", without);
        for (var tx : List.of(sameDaySecond, without, sameDayFirst)) {
            expected(allocate(treasurer(), tx, id, null), HttpStatus.OK);
        }
        assertThat(numbers(id))
                .containsExactly(
                        Map.entry(without, "-"), Map.entry(sameDayFirst, "J-01"), Map.entry(sameDaySecond, "J-02"));
        // Une dépense plus ancienne décale les numéros.
        expected(allocate(treasurer(), oldest, id, null), HttpStatus.OK);
        assertThat(numbers(id))
                .containsExactly(
                        Map.entry(oldest, "J-01"),
                        Map.entry(without, "-"),
                        Map.entry(sameDayFirst, "J-02"),
                        Map.entry(sameDaySecond, "J-03"));
    }

    private List<Map.Entry<UUID, String>> numbers(String id) {
        var numbers = new ArrayList<Map.Entry<UUID, String>>();
        for (var line : getJson(treasurer(), GRANTS + "/" + id + "/report").get("transactions")) {
            var number = line.get("receiptNumber");
            numbers.add(
                    Map.entry(UUID.fromString(line.get("id").asString()), number.isNull() ? "-" : number.asString()));
        }
        return numbers;
    }

    @Test
    void unknownGrantIs404() {
        expected(treasurer().get(GRANTS + "/" + UUID.randomUUID() + "/report"), HttpStatus.NOT_FOUND);
    }
}
