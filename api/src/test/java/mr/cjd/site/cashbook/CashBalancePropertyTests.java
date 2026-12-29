package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.util.Random;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * SC-002 : à tout moment, solde = solde d'ouverture + recettes validées − dépenses validées ± transferts. Jeu
 * d'opérations aléatoires (graine fixe, rejouable) passé par l'API, comparé à un calcul indépendant.
 */
class CashBalancePropertyTests extends CashBookIntegrationTest {

    @Test
    void balanceMatchesAnIndependentComputationOnRandomOperations() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var random = new Random(13);
        var accounts = new ArrayList<UUID>();
        var expected = new HashMap<UUID, Long>();
        for (int i = 0; i < 3; i++) {
            long opening = 1_000_000 + random.nextInt(10) * 1000L;
            var id = account(treasurer, "Compte " + i, i == 0 ? "CASH" : "BANK", opening);
            accounts.add(id);
            expected.put(id, opening);
        }
        var validated = new ArrayList<UUID>();
        for (int step = 0; step < 40; step++) {
            var account = accounts.get(random.nextInt(accounts.size()));
            long amount = 1 + random.nextInt(5000);
            var label = "Opération " + step;
            switch (random.nextInt(5)) {
                case 0 -> {
                    validated.add(id(record(treasurer, income(account, amount, label))));
                    expected.merge(account, amount, Long::sum);
                }
                case 1 -> {
                    var expense = id(record(treasurer, expense(account, amount, label, receipt(treasurer))));
                    var decision = random.nextInt(3);
                    if (decision == 0) {
                        expected(
                                admin.post(
                                        BASE + "/transactions/" + expense + "/validate",
                                        versioned(expense, "{\"confirmedWarnings\":[\"NEGATIVE_BALANCE\"]}")),
                                HttpStatus.OK);
                        expected.merge(account, -amount, Long::sum);
                        validated.add(expense);
                    } else if (decision == 1) {
                        admin.post(
                                BASE + "/transactions/" + expense + "/reject",
                                versioned(expense, "{\"reason\":\"non\"}"));
                    } // sinon : reste en attente, sans effet
                }
                case 2 -> {
                    var target = accounts.get((accounts.indexOf(account) + 1) % accounts.size());
                    validated.add(id(record(
                            treasurer, with(transfer(account, target, amount), "confirmedWarnings", new String[] {
                                "NEGATIVE_BALANCE", "DUPLICATE"
                            }))));
                    expected.merge(account, -amount, Long::sum);
                    expected.merge(target, amount, Long::sum);
                }
                case 3 -> {
                    if (!validated.isEmpty()) {
                        var victim = validated.remove(random.nextInt(validated.size()));
                        var detail = json(admin.get(BASE + "/transactions/" + victim));
                        expected(
                                admin.post(
                                        BASE + "/transactions/" + victim + "/cancel",
                                        versioned(victim, body(Map.of("reason", "test")))),
                                HttpStatus.OK);
                        undo(detail, expected);
                    }
                }
                default -> {
                    // rien : une étape vide garde le hasard varié
                }
            }
        }
        for (var account : accounts) {
            assertThat(balance(treasurer, account)).as(account.toString()).isEqualTo(expected.get(account));
        }
        assertThat(total(treasurer))
                .isEqualTo(expected.values().stream().mapToLong(Long::longValue).sum());
    }

    private static void undo(tools.jackson.databind.JsonNode detail, Map<UUID, Long> expected) {
        long amount = detail.get("amount").asLong();
        var account = UUID.fromString(detail.get("accountId").asString());
        switch (detail.get("type").asString()) {
            case "INCOME" -> expected.merge(account, -amount, Long::sum);
            case "EXPENSE" -> expected.merge(account, amount, Long::sum);
            default -> {
                var target = UUID.fromString(detail.get("targetAccountId").asString());
                expected.merge(account, amount, Long::sum);
                expected.merge(target, -amount, Long::sum);
            }
        }
    }
}
