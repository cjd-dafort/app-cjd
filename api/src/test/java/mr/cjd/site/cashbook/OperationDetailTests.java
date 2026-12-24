package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.cashbook.api.FiscalYear;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 013.1 : détail d'une opération, numéro, historique, règle de modification et annulation. */
class OperationDetailTests extends CashBookIntegrationTest {

    @Test
    @DisplayName("US1-1 : le détail montre numéro, catégorie, tiers, auteur, justificatif et historique")
    void detailShowsNumberAndHistory() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);

        var first = record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer)));
        var second = record(treasurer, income(cash, 2000, "Don"));

        var year = FiscalYear.of(LocalDate.now().minusDays(1)).start();
        assertThat(first.get("number").asString()).matches("OP-" + year + "-\\d{4,}");
        assertThat(sequence(second)).isEqualTo(sequence(first) + 1);
        assertThat(first.get("categoryName").asString()).isEqualTo("Autre");
        assertThat(first.get("payee").asString()).isEqualTo("Librairie de test");
        assertThat(first.get("createdBy").asString()).isNotBlank();
        assertThat(first.get("receipt").isNull()).isFalse();
        assertThat(first.get("history")).hasSize(1);
        assertThat(first.get("history").get(0).get("changes")).isEmpty();
    }

    @Test
    @DisplayName("US1-2 : une modification est tracée avec l'ancienne et la nouvelle valeur")
    void editKeepsOldAndNewValues() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var receipt = receipt(treasurer);
        var created = record(treasurer, expense(cash, 1500, "Cahiers", receipt));
        var expense = id(created);
        assertThat(created.get("canEdit").asBoolean()).isTrue();

        var edited = json(expected(
                treasurer.put(
                        BASE + "/transactions/" + expense,
                        versioned(expense, body(expense(cash, 1400, "Cahiers (20)", receipt)))),
                HttpStatus.OK));

        assertThat(edited.get("number").asString())
                .isEqualTo(created.get("number").asString());
        var changes = new ArrayList<String>();
        edited.get("history")
                .get(1)
                .get("changes")
                .forEach(c -> changes.add(c.get("field").asString() + " "
                        + c.get("from").asString() + " > " + c.get("to").asString()));
        assertThat(changes).containsExactly("AMOUNT 1500 > 1400", "LABEL Cahiers > Cahiers (20)");
        assertThatThrownBy(() -> jdbc.update("delete from cash_transaction_change"))
                .hasMessageContaining("ne se modifie ni ne se supprime");
        assertThatThrownBy(() -> jdbc.update("update cash_transaction set number_seq = 999"))
                .hasMessageContaining("ne change pas");
    }

    @Test
    @DisplayName("FR-002 : après 7 jours, ni bouton « Modifier » ni modification par l'API")
    void oldExpenseCannotBeEdited() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var receipt = receipt(treasurer);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt)));
        backdate(expense);

        assertThat(json(treasurer.get(BASE + "/transactions/" + expense))
                        .get("canEdit")
                        .asBoolean())
                .isFalse();
        var refused = expected(
                treasurer.put(
                        BASE + "/transactions/" + expense,
                        versioned(expense, body(expense(cash, 1400, "Cahiers", receipt)))),
                HttpStatus.CONFLICT);
        assertThat(refused.body()).contains("plus de 7 jours");
    }

    @Test
    @DisplayName("US1-3 : annulation motivée, contre-opération datée du jour, originale conservée « Annulée »")
    void cancellingKeepsTheOriginal() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        var operation = id(record(admin, income(cash, 2000, "Don saisi deux fois")));

        for (var reason : new String[] {"", "   "}) {
            expected(
                    admin.post(
                            BASE + "/transactions/" + operation + "/cancel",
                            versioned(operation, body(Map.of("reason", reason)))),
                    HttpStatus.BAD_REQUEST);
        }
        var cancelled = json(expected(
                admin.post(
                        BASE + "/transactions/" + operation + "/cancel",
                        versioned(operation, body(Map.of("reason", "Doublon")))),
                HttpStatus.OK));

        assertThat(cancelled.get("status").asString()).isEqualTo("CANCELLED");
        assertThat(cancelled.get("reversalLabel").asString()).isEqualTo("Annulation — Don saisi deux fois");
        var reversal = json(admin.get(
                BASE + "/transactions/" + cancelled.get("reversedById").asString()));
        assertThat(reversal.get("date").asString())
                .isEqualTo(
                        LocalDate.now(java.time.ZoneId.of("Africa/Nouakchott")).toString());
        assertThat(reversal.get("number").asString())
                .isNotEqualTo(cancelled.get("number").asString());
    }

    @Test
    void detailIsClosedToEditorsAndAnonymousVisitors() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        var operation = id(record(admin, income(cash, 2000, "Don")));

        expected(browser().get(BASE + "/transactions/" + operation), HttpStatus.UNAUTHORIZED);
        expected(openSession("EDITOR").browser().get(BASE + "/transactions/" + operation), HttpStatus.FORBIDDEN);
    }

    @Test
    void editAndCancelAreClosedToEditorsAndAnonymousVisitors() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        var operation = BASE + "/transactions/" + id(record(admin, income(cash, 2000, "Don")));
        var editor = openSession("EDITOR").browser();

        expected(browser().call("PUT", operation, "{}"), HttpStatus.UNAUTHORIZED);
        expected(browser().post(operation + "/cancel", "{\"reason\":\"x\"}"), HttpStatus.UNAUTHORIZED);
        expected(editor.put(operation, "{}"), HttpStatus.FORBIDDEN);
        expected(editor.post(operation + "/cancel", "{\"reason\":\"x\"}"), HttpStatus.FORBIDDEN);
    }

    private static int sequence(JsonNode node) {
        var number = node.get("number").asString();
        return Integer.parseInt(number.substring(number.lastIndexOf('-') + 1));
    }

    private void backdate(UUID transaction) {
        jdbc.update(
                "update cash_transaction set created_at = created_at - interval '8 days' where id = ?::uuid",
                transaction.toString());
    }
}
