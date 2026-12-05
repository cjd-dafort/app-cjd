package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US2 (recette) et US3 (dépense justifiée) ; FR-002, FR-004, FR-014. */
class IncomeAndExpenseTests extends CashBookIntegrationTest {

    @Test
    void incomeIsValidatedAtOnceAndRaisesTheBalance() {
        var treasurer = openSession("TREASURER").browser();
        var bankily = account(treasurer, "Bankily", "BANKILY", 0);

        var created = record(treasurer, income(bankily, 2000, "Don pour les cours du bac"));

        assertThat(created.get("status").asString()).isEqualTo("VALIDATED");
        assertThat(balance(treasurer, bankily)).isEqualTo(2000);
        assertThat(auditActions()).contains("cash.transaction.created");
    }

    @Test
    void amountMustBeAWholeNumberAboveZero() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 0);
        for (Object amount : new Object[] {0, -3, 12.5}) {
            var response = treasurer.post(BASE + "/transactions", body(with(income(cash, 1, "Don"), "amount", amount)));
            expected(response, HttpStatus.BAD_REQUEST);
            assertThat(response.body()).contains("Le montant doit être un nombre entier de MRU supérieur à 0");
        }
        assertThat(balance(treasurer, cash)).isZero();
    }

    @Test
    void futureDateIsRefused() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 0);
        var tomorrow = LocalDate.now().plusDays(2).toString();
        expected(
                treasurer.post(BASE + "/transactions", body(with(income(cash, 100, "Don"), "date", tomorrow))),
                HttpStatus.BAD_REQUEST);
    }

    @Test
    void pastFiscalYearIsAcceptedAndBelongsToItsOwnYear() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 0);
        // Rattrapage : une recette du 15 juin de l'exercice précédent (exercice qui change le 1er septembre).
        var today = LocalDate.now();
        int previousStart = (today.getMonthValue() >= 9 ? today.getYear() : today.getYear() - 1) - 1;
        var lateDate = LocalDate.of(previousStart + 1, 6, 15);

        var created = record(treasurer, with(income(cash, 700, "Don oublié"), "date", lateDate.toString()));

        assertThat(created.get("status").asString()).isEqualTo("VALIDATED");
        assertThat(created.get("fiscalYear").asString()).isEqualTo(previousStart + "-" + (previousStart + 1));
        assertThat(balance(treasurer, cash)).isEqualTo(700);
    }

    @Test
    void dueCategoryIsNotEnteredHere() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 0);
        var response =
                treasurer.post(BASE + "/transactions", body(with(income(cash, 500, "Cotisation"), "categoryId", DUE)));
        expected(response, HttpStatus.BAD_REQUEST);
        // et une catégorie de dépense ne convient pas à une recette
        expected(
                treasurer.post(
                        BASE + "/transactions", body(with(income(cash, 500, "Don"), "categoryId", OTHER_EXPENSE))),
                HttpStatus.BAD_REQUEST);
    }

    @Test
    void duplicateAsksForConfirmation() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 0);
        record(treasurer, income(cash, 700, "Don de la diaspora"));

        var again = treasurer.post(BASE + "/transactions", body(income(cash, 700, "  don de la DIASPORA ")));
        expected(again, HttpStatus.CONFLICT);
        assertThat(json(again).get("warnings").get(0).get("code").asString()).isEqualTo("DUPLICATE");

        record(treasurer, with(income(cash, 700, "Don de la diaspora"), "confirmedWarnings", new String[] {"DUPLICATE"
        }));
        assertThat(balance(treasurer, cash)).isEqualTo(1400);
    }

    @Test
    void expenseWithReceiptWaitsForValidation() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);

        var created = record(treasurer, expense(cash, 1500, "Cahiers et stylos", receipt(treasurer)));

        assertThat(created.get("status").asString()).isEqualTo("PENDING");
        assertThat(created.get("receipt").get("contentType").asString()).isEqualTo("image/jpeg");
        assertThat(balance(treasurer, cash)).isEqualTo(5000);
        var overview = json(treasurer.get(BASE + "/accounts"));
        assertThat(overview.get("pendingCount").asInt()).isEqualTo(1);
        assertThat(overview.get("pendingAmount").asLong()).isEqualTo(1500);
    }

    @Test
    void expenseWithoutReceiptIsRefused() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var response = treasurer.post(BASE + "/transactions", body(expense(cash, 1500, "Cahiers", null)));
        expected(response, HttpStatus.BAD_REQUEST);
        assertThat(response.body()).contains("Joignez un justificatif");
        // le bénéficiaire est obligatoire
        expected(
                treasurer.post(
                        BASE + "/transactions",
                        body(with(expense(cash, 1500, "Cahiers", receipt(treasurer)), "payee", " "))),
                HttpStatus.BAD_REQUEST);
    }

    @Test
    void aReceiptBelongsToOneTransactionOnly() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var receipt = receipt(treasurer);
        record(treasurer, expense(cash, 1500, "Cahiers", receipt));
        expected(
                treasurer.post(BASE + "/transactions", body(expense(cash, 900, "Stylos", receipt))),
                HttpStatus.BAD_REQUEST);
    }
}
