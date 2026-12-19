package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 022 (T026) : deux trésoriers encaissent le même mois en même temps ; une seule recette (R-05). */
class DuePaymentConcurrencyTests extends MembersIntegrationTest {

    private void race(long amount) throws Exception {
        scale(openSession("ADMIN").browser(), pastYear(), 500);
        var first = openSession("TREASURER").browser();
        var second = openSession("TREASURER").browser();
        var account = account(first, "Caisse simultanée", "CASH", 0);
        var id = member(first, "Simultané");
        Map<String, Object> fields = payment(account, amount, 500, List.of(0));

        var start = new CountDownLatch(1);
        var results = new ArrayList<Future<TestHttpClient.Reply>>();
        try (var pool = Executors.newFixedThreadPool(2)) {
            for (var browser : List.of(first, second)) {
                results.add(pool.submit(() -> {
                    start.await();
                    return pay(browser, id, pastYear(), fields);
                }));
            }
            start.countDown();
            var statuses = new ArrayList<Integer>();
            for (var result : results) {
                var reply = result.get();
                statuses.add(reply.status());
                if (reply.status() == HttpStatus.CONFLICT.value()) {
                    var problem = json(reply);
                    assertThat(problem.get("code").asString()).isEqualTo("DUES_CHANGED");
                    assertThat(problem.get("line").get("paid").asLong()).isEqualTo(amount);
                }
            }
            assertThat(statuses).containsExactlyInAnyOrder(201, 409);
        }
        assertThat(dueIncomes()).isEqualTo(amount);
        assertThat(jdbc.queryForObject("select count(*) from due_receipt", Long.class))
                .isEqualTo(1);
    }

    @Test
    void twoFullPaymentsCreateOneIncome() throws Exception {
        race(500);
    }

    @Test
    void twoIdenticalPartialPaymentsCreateOneIncome() throws Exception {
        race(200);
    }

    /** Revue de sécurité : le mois payé garde son prix même si la mensualité change au même moment (FR-006). */
    @Test
    void aPaymentAndAnAmountChangeNeverMixTheirPrices() throws Exception {
        currentScale(openSession("ADMIN").browser(), 500);
        var first = openSession("TREASURER").browser();
        var second = openSession("TREASURER").browser();
        var account = account(first, "Caisse croisée", "CASH", 0);
        for (int round = 0; round < 6; round++) {
            var id = member(first, "Croisé " + round);
            // Août, à venir, reste figé après l'annulation d'une avance : c'est le mois que le changement libère.
            var advance = json(expected(
                    pay(first, id, currentYear(), payment(account, 500, 500, List.of(11))), HttpStatus.CREATED));
            expected(
                    openSession("ADMIN")
                            .browser()
                            .post(
                                    DUES + "/payments/" + advance.get("id").asString() + "/cancel",
                                    body(Map.of("reason", "Essai"))),
                    HttpStatus.NO_CONTENT);
            var start = new CountDownLatch(1);
            try (var pool = Executors.newFixedThreadPool(2)) {
                var paid = pool.submit(() -> {
                    start.await();
                    return pay(first, id, currentYear(), payment(account, 500, 500, List.of(11)));
                });
                var changed = pool.submit(() -> {
                    start.await();
                    return second.put(
                            DUES + "/" + id + "/" + currentYear() + "/exception",
                            body(Map.of("amount", 900, "reason", "Essai")));
                });
                start.countDown();
                assertThat(changed.get().status()).isLessThan(300);
                assertThat(paid.get().status()).isIn(201, 409);
                var august = dueLine(first, id, currentYear()).get("months").get(11);
                var won = paid.get().status() == 201;
                assertThat(august.get("due").asLong()).isEqualTo(won ? 500 : 900);
                assertThat(august.get("state").asString()).isEqualTo(won ? "PAID" : "UPCOMING");
            }
        }
    }
}
