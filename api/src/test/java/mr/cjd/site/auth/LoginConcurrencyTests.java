package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;

/** Course sur la limite d'essais et plafond des hachages simultanés (revue de sécurité, I1). */
class LoginConcurrencyTests extends AuthIntegrationTest {

    @Test
    void concurrentAttemptsDoNotExceedLimitOfFive() throws Exception {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        definePassword(email, "un-bon-mot-de-passe");
        var executor = Executors.newFixedThreadPool(24);
        var start = new CountDownLatch(1);
        var statuses = new ArrayList<Integer>();
        try {
            var tasks = new ArrayList<java.util.concurrent.Future<Integer>>();
            for (int i = 0; i < 24; i++) {
                var visitor = browser().fromIp("198.51.100." + (i + 1));
                visitor.get("/api/auth/me"); // le jeton CSRF est obtenu avant le départ
                tasks.add(executor.submit(() -> {
                    start.await();
                    return visitor.post("/api/auth/login", identifiers(email, "mauvais-mot-de-passe"))
                            .status();
                }));
            }
            start.countDown();
            for (var task : tasks) {
                statuses.add(task.get());
            }
        } finally {
            executor.shutdownNow();
        }

        // Même depuis 24 adresses IP différentes, le compteur de l'adresse e-mail limite à 5 essais.
        assertThat(statuses.stream().filter(s -> s == 401).count()).isEqualTo(5);
        assertThat(statuses.stream().filter(s -> s == 429).count()).isEqualTo(19);
        assertThat(statuses).containsOnly(401, 429);
    }

    @Test
    void successfulLoginDoesNotConsumeAttempts() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        definePassword(email, "un-bon-mot-de-passe");

        // 12 connexions réussies de suite : la limite de 5 ne compte que les échecs.
        List<Integer> statuses = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            statuses.add(browser()
                    .post("/api/auth/login", identifiers(email, "un-bon-mot-de-passe"))
                    .status());
        }
        assertThat(statuses).containsOnly(200);
    }

    @Test
    void overlongFieldsAreRejected() {
        var tooLong = "a".repeat(129);
        assertThat(browser()
                        .post("/api/auth/login", identifiers(address(), tooLong))
                        .status())
                .isEqualTo(400);
        var tooLongAddress = "a".repeat(250) + "@exemple.test";
        assertThat(browser()
                        .post("/api/auth/link", json("email", tooLongAddress))
                        .status())
                .isEqualTo(400);
        assertThat(browser()
                        .post("/api/auth/login", identifiers(tooLongAddress, "x"))
                        .status())
                .isEqualTo(400);
    }
}
