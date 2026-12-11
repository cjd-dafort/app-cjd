package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US3.1, US3.2 : rapport d'une subvention pour son bailleur, et son export CSV. */
class GrantReportTests extends ReportsIntegrationTest {

    private record Scenario(String grantId, UUID income, UUID expense, UUID cancelled) {}

    private Scenario scenario() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 0);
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
    void csvExportHasSameLinesAndIsLogged() {
        var s = scenario();
        var csv = treasurer().getBytes(GRANTS + "/" + s.grantId() + "/report/export.csv");
        assertThat(csv.status()).isEqualTo(200);
        assertThat(csv.header("Content-Type")).startsWith("text/csv");
        assertThat(csv.header("Content-Disposition")).startsWith("attachment");
        var text = new String(csv.bytes(), StandardCharsets.UTF_8);
        assertThat(text).startsWith("﻿Date;Type;Libellé;Catégorie;Montant (MRU);Statut;Compté;Justificatif\r\n");
        var rows = text.split("\r\n");
        assertThat(rows).hasSize(4);
        assertThat(rows[1]).contains(";Recette;").contains(";250000;Validée;Oui;");
        assertThat(rows[2]).contains(";Dépense;").contains(";Cours et fournitures;80000;Validée;Oui;J-");
        assertThat(rows[3]).contains(";20000;Annulée;Non;");
        assertThat(auditActions()).contains("report.exported");
    }

    @Test
    void unknownGrantIs404() {
        expected(treasurer().get(GRANTS + "/" + UUID.randomUUID() + "/report"), HttpStatus.NOT_FOUND);
    }
}
