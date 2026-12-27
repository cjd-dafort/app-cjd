package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US6 : journal filtré, détail avec historique, export CSV inscrit au journal d'activité ; FR-010, FR-011. */
class JournalTests extends CashBookIntegrationTest {

    @Test
    void journalIsSortedAndFiltered() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 10000);
        var bankily = account(treasurer, "Bankily", "BANKILY", 0);
        var old = LocalDate.now().minusDays(40).toString();
        record(treasurer, with(income(bankily, 2000, "Don ancien"), "date", old));
        record(treasurer, income(bankily, 3000, "Don récent"));
        record(treasurer, expense(cash, 500, "Taxi", receipt(treasurer)));
        record(treasurer, transfer(cash, bankily, 1000));

        var all = json(treasurer.get(BASE + "/transactions")).get("items");
        assertThat(all).hasSize(4);
        assertThat(all.get(3).get("label").asString()).isEqualTo("Don ancien");

        var onBankily = json(treasurer.get(BASE + "/transactions?accountId=" + bankily));
        assertThat(onBankily.get("total").asInt()).isEqualTo(3); // le transfert vers Bankily en fait partie
        var recent = json(treasurer.get(BASE + "/transactions?accountId=" + bankily + "&from="
                + LocalDate.now().minusDays(7)));
        assertThat(recent.get("total").asInt()).isEqualTo(2);
        assertThat(json(treasurer.get(BASE + "/transactions?type=EXPENSE"))
                        .get("total")
                        .asInt())
                .isEqualTo(1);
        assertThat(json(treasurer.get(BASE + "/transactions?status=PENDING"))
                        .get("total")
                        .asInt())
                .isEqualTo(1);
        assertThat(json(treasurer.get(BASE + "/transactions?categoryId=" + DONATION))
                        .get("total")
                        .asInt())
                .isEqualTo(2);
        var page = json(treasurer.get(BASE + "/transactions"));
        // FR-019 : totaux des seules opérations validées, transfert exclu (il ne change pas le total du club).
        assertThat(page.get("incomeTotal").asLong()).isEqualTo(5000);
        assertThat(page.get("expenseTotal").asLong()).isZero(); // la dépense attend sa validation
        // Solde du mois (SPEC 011.2) : le don d'il y a 40 jours n'est pas du mois en cours.
        assertThat(page.get("monthIncome").asLong()).isEqualTo(3000);
        assertThat(page.get("monthExpense").asLong()).isZero();
    }

    @Test
    void detailShowsTheHistoryWithNamesNeverEmails() {
        var treasurer = openSession("TREASURER");
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer.browser(), "Espèces", "CASH", 5000);
        var expense = id(record(treasurer.browser(), expense(cash, 1500, "Cahiers", receipt(treasurer.browser()))));
        admin.post(BASE + "/transactions/" + expense + "/validate", versioned(expense, "{}"));

        var detail = admin.get(BASE + "/transactions/" + expense);
        var history = json(detail).get("history");
        assertThat(history).hasSize(2);
        assertThat(history.get(0).get("action").asString()).isEqualTo("cash.transaction.created");
        assertThat(history.get(1).get("action").asString()).isEqualTo("cash.transaction.validated");
        assertThat(detail.body()).doesNotContain(treasurer.email());
    }

    @Test
    void exportContainsTheFilteredRowsAndIsLogged() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 0);
        var bank = account(treasurer, "Banque", "BANK", 0);
        record(treasurer, income(cash, 2000, "=HYPERLINK(\"x\")"));
        record(treasurer, income(bank, 3000, "Subvention; tranche 1"));

        var csv = treasurer.getBytes(BASE + "/transactions/export.csv?accountId=" + cash);
        assertThat(csv.status()).isEqualTo(200);
        assertThat(csv.header("Content-Type")).startsWith("text/csv");
        var text = new String(csv.bytes(), StandardCharsets.UTF_8);
        assertThat(text).startsWith("﻿Date;Type;Statut;");
        assertThat(text.split("\r\n")).hasSize(2);
        assertThat(text).contains("'=HYPERLINK").contains(";2000;").doesNotContain("Subvention");
        assertThat(auditActions()).contains("cash.export");
        expected(treasurer.get(BASE + "/transactions?type=NOPE"), HttpStatus.BAD_REQUEST);
    }
}
