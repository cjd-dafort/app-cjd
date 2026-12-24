package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US2.1, US2.3, US2.5, FR-004, FR-015 : subventions, chiffres, clôture, suppression. */
class GrantTests extends ReportsIntegrationTest {

    @Test
    void figuresFollowAllocatedValidatedTransactions() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 0);
        var grant = grant(treasurer(), "Bailleur X", 500_000);
        var id = grant.get("id").asString();
        assertThat(grant.get("status").asString()).isEqualTo("ONGOING");
        assertThat(grant.get("spentShare").asInt()).isZero();
        assertThat(grant.get("toReceive").asLong()).isEqualTo(500_000);

        expected(allocate(treasurer(), incomeOn(admin, cash, day(1), 150_000, DONATION), id, null), HttpStatus.OK);
        expected(allocate(treasurer(), incomeOn(admin, cash, day(2), 100_000, DONATION), id, null), HttpStatus.OK);
        expected(allocate(treasurer(), expenseOn(admin, cash, day(3), 80_000, COURSES), id, null), HttpStatus.OK);
        // Une dépense à valider rattachée ne compte pas.
        expected(
                allocate(treasurer(), pendingExpenseOn(treasurer(), cash, day(4), 9_000, COURSES), id, null),
                HttpStatus.OK);

        var figures = getJson(treasurer(), GRANTS + "/" + id);
        assertThat(figures.get("received").asLong()).isEqualTo(250_000);
        assertThat(figures.get("spent").asLong()).isEqualTo(80_000);
        assertThat(figures.get("spentShare").asInt()).isEqualTo(32);
        assertThat(figures.get("remaining").asLong()).isEqualTo(170_000);
        assertThat(figures.get("toReceive").asLong()).isEqualTo(250_000);
        assertThat(figures.get("overrun").asLong()).isZero();
        assertThat(figures.get("allocationCount").asInt()).isEqualTo(4);
        assertThat(auditActions()).contains("grant.created", "cash.transaction.allocated");
    }

    @Test
    void overrunAndNegativeRemaining() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 0);
        var id = grant(treasurer(), "Bailleur Y", 10_000).get("id").asString();
        allocate(treasurer(), incomeOn(admin, cash, day(1), 5_000, DONATION), id, null);
        allocate(treasurer(), expenseOn(admin, cash, day(2), 12_000, COURSES), id, null);
        var figures = getJson(admin, GRANTS + "/" + id);
        assertThat(figures.get("remaining").asLong()).isEqualTo(-7_000);
        assertThat(figures.get("overrun").asLong()).isEqualTo(2_000);
        assertThat(figures.get("spentShare").asInt()).isEqualTo(240);
    }

    @Test
    void closeReopenAndDefaultList() {
        var admin = openSession("ADMIN").browser();
        var grant = grant(treasurer(), "Bailleur Z", 1_000);
        var id = grant.get("id").asString();
        expected(treasurer().post(GRANTS + "/" + id + "/close", "{}"), HttpStatus.BAD_REQUEST);
        expected(treasurer().post(GRANTS + "/" + id + "/close", "{\"version\":99}"), HttpStatus.CONFLICT);
        var closed = json(expected(
                treasurer()
                        .post(
                                GRANTS + "/" + id + "/close",
                                "{\"version\":" + grant.get("version").asInt() + "}"),
                HttpStatus.OK));
        assertThat(closed.get("status").asString()).isEqualTo("CLOSED");
        assertThat(getJson(admin, GRANTS)).isEmpty();
        assertThat(getJson(admin, GRANTS + "?status=ALL")).hasSize(1);
        assertThat(getJson(admin, GRANTS + "?status=CLOSED")).hasSize(1);
        var reopened = json(expected(
                treasurer()
                        .post(
                                GRANTS + "/" + id + "/reopen",
                                "{\"version\":" + closed.get("version").asInt() + "}"),
                HttpStatus.OK));
        assertThat(reopened.get("status").asString()).isEqualTo("ONGOING");
        assertThat(auditActions()).contains("grant.closed", "grant.reopened");
        assertThat(journal("grant.closed")).singleElement().asString().endsWith("statut : en cours → clôturée");
        assertThat(journal("grant.reopened")).singleElement().asString().endsWith("statut : clôturée → en cours");
    }

    @Test
    void deleteOnlyWithoutAllocation() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 0);
        var used = grant(treasurer(), "Bailleur A", 1_000);
        allocate(
                treasurer(),
                incomeOn(admin, cash, day(1), 500, DONATION),
                used.get("id").asString(),
                null);
        var refused = expected(
                treasurer()
                        .call(
                                "DELETE",
                                GRANTS + "/" + used.get("id").asString() + "?version="
                                        + used.get("version").asInt(),
                                ""),
                HttpStatus.CONFLICT);
        assertThat(refused.body()).contains("Clôturez la subvention");
        var free = grant(treasurer(), "Bailleur B", 1_000);
        expected(
                treasurer()
                        .call(
                                "DELETE",
                                GRANTS + "/" + free.get("id").asString() + "?version="
                                        + free.get("version").asInt(),
                                ""),
                HttpStatus.NO_CONTENT);
        expected(admin.get(GRANTS + "/" + free.get("id").asString()), HttpStatus.NOT_FOUND);
    }

    @Test
    void validationAndVersions() {
        var grant = grant(treasurer(), "Bailleur C", 1_000);
        var id = grant.get("id").asString();
        Map<String, Object> base = new LinkedHashMap<>();
        base.put("funder", "Bailleur C");
        base.put("title", "Intitulé");
        base.put("grantedAmount", 1_000);
        base.put("startDate", "2026-09-01");
        base.put("endDate", "2027-08-31");
        for (var invalid : java.util.List.of(
                with(base, "funder", " "),
                with(base, "funder", "x".repeat(101)),
                with(base, "title", "x".repeat(141)),
                with(base, "grantedAmount", 0),
                with(base, "grantedAmount", 10.5),
                with(base, "endDate", "2026-08-31"),
                with(base, "agreementReference", "x".repeat(101)))) {
            expected(treasurer().post(GRANTS, body(invalid)), HttpStatus.BAD_REQUEST);
        }
        expected(treasurer().put(GRANTS + "/" + id, body(base)), HttpStatus.BAD_REQUEST);
        expected(treasurer().put(GRANTS + "/" + id, body(with(base, "version", 42))), HttpStatus.CONFLICT);
        var updated = json(expected(
                treasurer()
                        .put(
                                GRANTS + "/" + id,
                                body(with(base, "version", grant.get("version").asInt()))),
                HttpStatus.OK));
        assertThat(updated.get("title").asString()).isEqualTo("Intitulé");
        assertThat(updated.get("agreementReference").isNull()).isTrue();
    }

    @Test
    void journalShowsChangedValues() {
        var grant = grant(treasurer(), "Bailleur C", 1_000);
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("funder", "Bailleur C");
        fields.put("title", grant.get("title").asString());
        fields.put("grantedAmount", 8_500);
        fields.put("startDate", grant.get("startDate").asString());
        fields.put("endDate", grant.get("endDate").asString());
        fields.put("agreementReference", "CONV-7");
        fields.put("version", grant.get("version").asInt());
        expected(treasurer().put(GRANTS + "/" + grant.get("id").asString(), body(fields)), HttpStatus.OK);

        var name = "Bailleur C · " + grant.get("title").asString();
        assertThat(journal("grant.created")).containsExactly(name + " · 1 000 MRU");
        assertThat(journal("grant.updated"))
                .singleElement()
                .asString()
                .startsWith(name + " | montant accordé : 1 000 MRU → 8 500 MRU")
                .contains("→ CONV-7");
    }
}
