package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import org.junit.jupiter.api.DisplayName;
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

    @Test
    @DisplayName("013.4 US2 : un don garde le choix du donateur, jusque dans sa contre-passation")
    void donationKeepsTheDonorChoice() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces dons", "CASH", 0);

        var anonymous = record(admin, with(income(cash, 1000, "Don anonyme"), "donorAnonymous", true));
        var named = record(
                admin, with(with(income(cash, 2000, "Don cité"), "donorNamePublic", true), "payee", "Donateur test"));

        assertThat(anonymous.get("donorAnonymous").asBoolean()).isTrue();
        assertThat(anonymous.get("donorNamePublic").asBoolean()).isFalse();
        assertThat(named.get("donorNamePublic").asBoolean()).isTrue();
        var reversal = json(expected(
                admin.post(
                        BASE + "/transactions/" + id(named) + "/cancel",
                        versioned(id(named), body(java.util.Map.of("reason", "Erreur")))),
                HttpStatus.OK));
        assertThat(jdbc.queryForObject(
                        "select bool_and(donor_name_public) from cash_transaction where payee = 'Donateur test'",
                        Boolean.class))
                .as(reversal.toString())
                .isTrue();
        assertThatThrownBy(() ->
                        jdbc.update("update cash_transaction set donor_anonymous = false where id = ?", id(anonymous)))
                .hasMessageContaining("ne se modifie pas");
    }

    @Test
    @DisplayName("013.4 FR-001 à FR-003 : choix refusés hors don, cumulés, ou contraires au nom")
    void donorChoiceRules() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces refus", "CASH", 0);
        var donation = income(cash, 100, "Don");
        for (var refused : java.util.List.of(
                with(with(donation, "categoryId", OTHER_INCOME), "donorAnonymous", true),
                with(with(with(donation, "donorAnonymous", true), "donorNamePublic", true), "payee", "Nom"),
                with(with(donation, "donorAnonymous", true), "payee", "Nom"),
                with(donation, "donorNamePublic", true))) {
            expected(treasurer.post(BASE + "/transactions", body(refused)), HttpStatus.BAD_REQUEST);
        }
        var bank = account(treasurer, "Banque refus", "BANK", 500);
        for (var refused : java.util.List.of(
                with(expense(bank, 100, "Cahiers", receipt(treasurer)), "donorAnonymous", true),
                with(transfer(bank, cash, 100), "donorNamePublic", true))) {
            expected(treasurer.post(BASE + "/transactions", body(refused)), HttpStatus.BAD_REQUEST);
        }
        assertThat(balance(treasurer, cash)).isZero();
    }
}
