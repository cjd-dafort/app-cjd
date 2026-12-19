package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4.1, US4.2 : état des cotisations de l'exercice, égal au suivi de la SPEC 014/022, sans aucun nom. */
class DuesSummaryTests extends ReportsIntegrationTest {

    private static final String DUES = "/api/admin/dues";
    private static final String[] NAMES = {"Zeinabou Témoin", "Sidi Témoin", "Mariem Témoin", "Ahmed Témoin"};
    private static int phone = 36000000;

    private UUID member(TestHttpClient admin, String name) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("name", name);
        fields.put("phone", String.valueOf(++phone));
        fields.put("joinedOn", LocalDate.now().minusYears(3).toString());
        fields.put("category", "ACTIVE_MEMBER");
        return id(json(expected(admin.post("/api/admin/members", body(fields)), HttpStatus.CREATED)));
    }

    private void pay(TestHttpClient admin, UUID member, int year, UUID account, long amount) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("amount", amount);
        fields.put("paidOn", LocalDate.now().toString());
        fields.put("accountId", account);
        fields.put("months", java.util.List.of(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11));
        fields.put("expectedDue", amount);
        expected(admin.post(DUES + "/" + member + "/" + year + "/payments", body(fields)), HttpStatus.CREATED);
    }

    /** Exercice précédent (mois tous échus) : barème 50 MRU, 4 membres, 3 à jour, 1 en retard. */
    private int scenario() {
        var admin = openSession("ADMIN").browser();
        int year = currentYear().start() - 1;
        expected(admin.put(DUES + "/scales/" + year, "{\"amounts\":{\"ACTIVE_MEMBER\":50}}"), HttpStatus.OK);
        var account = account(admin, "Caisse cotisations", "CASH", 0);
        for (int i = 0; i < NAMES.length; i++) {
            var id = member(admin, NAMES[i]);
            if (i < 3) {
                pay(admin, id, year, account, 600);
            }
        }
        return year;
    }

    @Test
    void summaryMatchesDueOverviewWithoutNames() {
        int year = scenario();
        var reply = expected(treasurer().get("/api/admin/reports/dues?year=" + year), HttpStatus.OK);
        var summary = json(reply);
        var overview = json(expected(treasurer().get(DUES + "?fiscalYear=" + year), HttpStatus.OK));

        assertThat(summary.get("year").asInt()).isEqualTo(year);
        assertThat(summary.get("amountKnown").asBoolean()).isTrue();
        assertThat(summary.get("counts").get("UP_TO_DATE").asLong()).isEqualTo(3);
        assertThat(summary.get("counts").get("LATE").asLong()).isEqualTo(1);
        assertThat(summary.get("counts").get("PARTIAL").asLong()).isZero();
        assertThat(summary.get("counts").get("EXEMPT").asLong()).isZero();
        assertThat(summary.get("counts").get("UNKNOWN_AMOUNT").asLong()).isZero();
        assertThat(summary.get("collected").asLong())
                .isEqualTo(overview.get("collected").asLong())
                .isEqualTo(1800);
        assertThat(summary.get("expected").asLong())
                .isEqualTo(overview.get("expected").asLong())
                .isEqualTo(2400);
        assertThat(summary.get("expectedToDate").asLong())
                .isEqualTo(overview.get("expectedToDate").asLong());
        assertThat(summary.get("memberCount").asInt()).isEqualTo(4);
        assertThat(summary.has("lines")).isFalse();
        for (var name : NAMES) {
            assertThat(reply.body()).doesNotContain(name);
        }
    }

    @Test
    void publicCsvHasCountsAndTotalsOnlyAndIsLogged() {
        int year = scenario();
        var csv = treasurer().getBytes("/api/admin/reports/dues/export.csv?year=" + year);
        assertThat(csv.status()).isEqualTo(200);
        assertThat(csv.header("Content-Type")).startsWith("text/csv");
        var text = new String(csv.bytes(), StandardCharsets.UTF_8);
        assertThat(text).startsWith("﻿État des cotisations;Exercice " + year + "-" + (year + 1) + "\r\n");
        assertThat(text).contains("À jour;3\r\n").contains("En retard;1\r\n").contains("Total encaissé (MRU);1800\r\n");
        for (var name : NAMES) {
            assertThat(text).doesNotContain(name);
        }
        assertThat(auditActions()).contains("report.exported");
    }

    @Test
    void missingOrFutureYearIs400() {
        expected(treasurer().get("/api/admin/reports/dues"), HttpStatus.BAD_REQUEST);
        expected(
                treasurer().get("/api/admin/reports/dues?year=" + (currentYear().start() + 1)), HttpStatus.BAD_REQUEST);
    }
}
