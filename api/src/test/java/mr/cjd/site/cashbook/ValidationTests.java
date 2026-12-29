package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4 : valider ou rejeter une dépense ; FR-005. */
class ValidationTests extends CashBookIntegrationTest {

    @Test
    void adminValidatesAndTheBalanceDrops() {
        var treasurer = openSession("TREASURER");
        var admin = openSession("ADMIN");
        var cash = account(treasurer.browser(), "Espèces", "CASH", 5000);
        var expense = id(record(treasurer.browser(), expense(cash, 1500, "Cahiers", receipt(treasurer.browser()))));

        var queue =
                json(admin.browser().get(BASE + "/transactions?status=PENDING")).get("items");
        assertThat(queue).hasSize(1);
        var detail = json(admin.browser().get(BASE + "/transactions/" + expense));
        assertThat(detail.get("canDecide").asBoolean()).isTrue();
        assertThat(detail.get("receipt").isNull()).isFalse();

        var validated = json(expected(
                admin.browser().post(BASE + "/transactions/" + expense + "/validate", versioned(expense, "{}")),
                HttpStatus.OK));

        assertThat(validated.get("status").asString()).isEqualTo("VALIDATED");
        assertThat(validated.get("decidedBy").asString()).isEqualTo("Membre de test");
        assertThat(validated.get("decidedAt").isNull()).isFalse();
        assertThat(balance(admin.browser(), cash)).isEqualTo(3500);
        assertThat(auditActions()).contains("cash.transaction.validated");
    }

    @Test
    void rejectNeedsAReasonAndLeavesTheBalance() {
        var treasurer = openSession("TREASURER");
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer.browser(), "Espèces", "CASH", 5000);
        var expense = id(record(treasurer.browser(), expense(cash, 1500, "Cahiers", receipt(treasurer.browser()))));

        expected(
                admin.post(BASE + "/transactions/" + expense + "/reject", versioned(expense, "{\"reason\":\"  \"}")),
                HttpStatus.BAD_REQUEST);
        var rejected = json(expected(
                admin.post(
                        BASE + "/transactions/" + expense + "/reject",
                        versioned(expense, body(Map.of("reason", "Le reçu ne mentionne pas la quantité.")))),
                HttpStatus.OK));

        assertThat(rejected.get("status").asString()).isEqualTo("REJECTED");
        assertThat(balance(admin, cash)).isEqualTo(5000);
        var seenByTreasurer = json(treasurer.browser().get(BASE + "/transactions/" + expense));
        assertThat(seenByTreasurer.get("rejectReason").asString()).isEqualTo("Le reçu ne mentionne pas la quantité.");
        assertThat(seenByTreasurer.get("canEdit").asBoolean()).isTrue();
    }

    @Test
    void adminCannotValidateTheirOwnExpense() {
        var admin = openSession("ADMIN").browser();
        var other = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 5000);
        var expense = id(record(admin, expense(cash, 1500, "Cahiers", receipt(admin))));

        assertThat(json(admin.get(BASE + "/transactions/" + expense))
                        .get("canDecide")
                        .asBoolean())
                .isFalse();
        var refused = admin.post(BASE + "/transactions/" + expense + "/validate", versioned(expense, "{}"));
        expected(refused, HttpStatus.FORBIDDEN);
        assertThat(refused.body()).contains("Une autre personne doit valider");
        // Le rejet suit la même règle (clarification du 2026-12-02) ; tant qu'aucun autre administrateur
        // ne décide, la dépense reste « À valider ».
        expected(
                admin.post(
                        BASE + "/transactions/" + expense + "/reject",
                        versioned(expense, "{\"reason\":\"Erreur de saisie\"}")),
                HttpStatus.FORBIDDEN);
        assertThat(json(admin.get(BASE + "/transactions/" + expense))
                        .get("status")
                        .asString())
                .isEqualTo("PENDING");

        expected(other.post(BASE + "/transactions/" + expense + "/validate", versioned(expense, "{}")), HttpStatus.OK);
    }

    /** FR-018 : le panneau « À valider » sait, pour chaque dépense de la liste, si l'utilisateur peut décider. */
    @Test
    void listShowsDecisionRightPerUser() {
        var author = openSession("ADMIN").browser();
        var other = openSession("ADMIN").browser();
        var treasurer = openSession("TREASURER").browser();
        var cash = account(author, "Espèces", "CASH", 5000);
        var pending = id(record(author, expense(cash, 1500, "Cahiers", receipt(author))));
        var decided = id(record(author, expense(cash, 700, "Craies", receipt(author))));
        expected(other.post(BASE + "/transactions/" + decided + "/validate", versioned(decided, "{}")), HttpStatus.OK);

        java.util.function.BiFunction<mr.cjd.site.auth.TestHttpClient, Object, Boolean> right = (who, id) -> {
            for (var row : json(who.get(BASE + "/transactions")).get("items")) {
                if (row.get("id").asString().equals(id.toString())) {
                    return row.get("canDecide").asBoolean();
                }
            }
            throw new AssertionError("opération absente du journal : " + id);
        };
        assertThat(right.apply(other, pending)).isTrue();
        assertThat(right.apply(author, pending)).isFalse();
        assertThat(right.apply(treasurer, pending)).isFalse();
        assertThat(right.apply(other, decided)).isFalse();
        // « Pièce » du panneau : l'identifiant du justificatif est donné avec la ligne.
        for (var row : json(other.get(BASE + "/transactions")).get("items")) {
            assertThat(row.get("hasReceipt").asBoolean()).isTrue();
            expected(other.get(BASE + "/receipts/" + row.get("receiptId").asString()), HttpStatus.OK);
        }
    }

    @Test
    void treasurerSeesTheQueueWithoutDecisionButtons() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));

        var detail = json(treasurer.get(BASE + "/transactions/" + expense));
        assertThat(detail.get("canDecide").asBoolean()).isFalse();
        assertThat(json(treasurer.get(BASE + "/accounts")).get("canValidate").asBoolean())
                .isFalse();
        expected(
                treasurer.post(BASE + "/transactions/" + expense + "/validate", versioned(expense, "{}")),
                HttpStatus.FORBIDDEN);
    }

    @Test
    void validationThatEmptiesTheAccountAsksForConfirmation() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 1500);
        var first = id(record(treasurer, expense(cash, 1000, "Craies", receipt(treasurer))));
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));
        expected(admin.post(BASE + "/transactions/" + first + "/validate", versioned(first, "{}")), HttpStatus.OK);

        var warned = admin.post(BASE + "/transactions/" + expense + "/validate", versioned(expense, "{}"));
        expected(warned, HttpStatus.CONFLICT);
        assertThat(json(warned).get("warnings").get(0).get("code").asString()).isEqualTo("NEGATIVE_BALANCE");

        expected(
                admin.post(
                        BASE + "/transactions/" + expense + "/validate",
                        versioned(expense, "{\"confirmedWarnings\":[\"NEGATIVE_BALANCE\"]}")),
                HttpStatus.OK);
        assertThat(balance(admin, cash)).isEqualTo(-1000);
    }

    @Test
    void alreadyHandledExpenseAnswers409() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));
        expected(admin.post(BASE + "/transactions/" + expense + "/validate", versioned(expense, "{}")), HttpStatus.OK);

        var again = admin.post(
                BASE + "/transactions/" + expense + "/reject", versioned(expense, "{\"reason\":\"trop tard\"}"));
        expected(again, HttpStatus.CONFLICT);
        assertThat(again.body()).contains("Déjà traitée");
        expected(
                admin.post(
                        BASE + "/transactions/" + UUID.randomUUID() + "/validate", versioned(UUID.randomUUID(), "{}")),
                HttpStatus.NOT_FOUND);
    }

    @Test
    void decisionWithoutVersionIsRefused() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));

        var refused = admin.post(BASE + "/transactions/" + expense + "/validate", "{}");
        expected(refused, HttpStatus.BAD_REQUEST);
        assertThat(refused.body()).contains("rechargez-la");
        expected(
                treasurer.put(BASE + "/transactions/" + expense, body(expense(cash, 1400, "Cahiers", null))),
                HttpStatus.BAD_REQUEST);
        assertThat(json(admin.get(BASE + "/transactions/" + expense))
                        .get("status")
                        .asString())
                .isEqualTo("PENDING");

        // rejet et annulation exigent aussi la version
        expected(
                admin.post(BASE + "/transactions/" + expense + "/reject", "{\"reason\":\"Reçu illisible\"}"),
                HttpStatus.BAD_REQUEST);
        var donation = id(record(treasurer, income(cash, 2000, "Don")));
        expected(
                admin.post(BASE + "/transactions/" + donation + "/cancel", "{\"reason\":\"Erreur de saisie\"}"),
                HttpStatus.BAD_REQUEST);
        assertThat(json(admin.get(BASE + "/transactions/" + donation))
                        .get("status")
                        .asString())
                .isEqualTo("VALIDATED");
    }

    @Test
    void staleVersionAsksToReload() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var receipt = receipt(treasurer);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt)));
        // l'administrateur lit la dépense, le trésorier la corrige entre-temps
        var seen = versioned(expense, "{}");
        expected(
                treasurer.put(
                        BASE + "/transactions/" + expense,
                        versioned(expense, body(expense(cash, 1400, "Cahiers", receipt)))),
                HttpStatus.OK);

        for (var decision : java.util.List.of("/validate", "/reject")) {
            var body = decision.equals("/reject")
                    ? seen.substring(0, seen.length() - 1) + ",\"reason\":\"Montant faux\"}"
                    : seen;
            var refused = admin.post(BASE + "/transactions/" + expense + decision, body);
            expected(refused, HttpStatus.CONFLICT);
            assertThat(refused.body()).contains("Rechargez");
        }
        var current = json(admin.get(BASE + "/transactions/" + expense));
        assertThat(current.get("status").asString()).isEqualTo("PENDING");
        assertThat(current.get("amount").asLong()).isEqualTo(1400);
    }
}
