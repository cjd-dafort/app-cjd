package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US5.1 à US5.3 : bilan de l'exercice en CSV, journal de la caisse filtré sur l'exercice, exports journalisés. */
class AnnualExportTests extends ReportsIntegrationTest {

    @Test
    void annualCsvHasSameFiguresAsScreenAndIsLogged() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 2000);
        incomeOn(admin, cash, day(1), 30_000, DONATION);
        expenseOn(admin, cash, day(3), 9_000, COURSES);
        expenseOn(admin, cash, day(4), 3_000, TRANSPORT);
        int year = currentYear().start();
        var report = getJson(treasurer(), "/api/admin/reports/annual?year=" + year);

        var csv = treasurer().getBytes("/api/admin/reports/annual/export.csv?year=" + year);
        assertThat(csv.status()).isEqualTo(200);
        assertThat(csv.header("Content-Type")).startsWith("text/csv");
        assertThat(csv.header("Content-Disposition"))
                .contains("bilan-" + currentYear().label() + ".csv");
        var text = new String(csv.bytes(), StandardCharsets.UTF_8);
        var lines = Arrays.asList(text.substring(1).split("\r\n"));
        assertThat(lines.getFirst())
                .isEqualTo("Bilan de l'exercice;" + currentYear().label() + ";Non clôturé (provisoire)");
        assertThat(lines)
                .contains("Recettes;" + report.get("income").asLong())
                .contains("Dépenses;" + report.get("expense").asLong())
                .contains("Résultat;" + report.get("result").asLong())
                .contains("Dépenses par catégorie;Montant (MRU);Part (%)")
                .contains("Cours et fournitures;9000;75")
                .contains("Transport;3000;25")
                .contains("Mois;Recettes (MRU);Dépenses (MRU)")
                .contains("Compte;Ouverture (MRU);Entrées (MRU);Sorties (MRU);Clôture (MRU)")
                .contains("Espèces;0;32000;12000;20000")
                .contains("Total hors transferts;0;32000;12000;20000");
        assertThat(lines.stream().filter(l -> l.matches("\\d{4}-\\d{2};\\d+;\\d+")))
                .hasSize(12);
        assertThat(auditActions()).contains("report.exported");
        var label = jdbc.queryForObject(
                "select label from audit_log where action = 'report.exported' order by id desc limit 1", String.class);
        assertThat(label).contains(currentYear().label());
    }

    @Test
    void cashJournalFilteredOnYearIsLogged() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 1_000, DONATION);
        var y = currentYear();
        var csv = treasurer().getBytes(BASE + "/transactions/export.csv?from=" + y.firstDay() + "&to=" + y.lastDay());
        assertThat(csv.status()).isEqualTo(200);
        assertThat(new String(csv.bytes(), StandardCharsets.UTF_8).split("\r\n"))
                .hasSize(2);
        assertThat(auditActions()).contains("cash.export");
    }

    @Test
    void missingYearIs400() {
        expected(treasurer().get("/api/admin/reports/annual/export.csv"), HttpStatus.BAD_REQUEST);
    }
}
