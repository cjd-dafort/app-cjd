package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.cashbook.CashBookIntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Compteurs du menu (SPEC 026, FR-003) : dépenses à valider pour l'administrateur seulement. */
class CountersTests extends CashBookIntegrationTest {

    private JsonNode counters(TestHttpClient browser) {
        return json(expected(browser.get("/api/admin/counters"), HttpStatus.OK));
    }

    @Test
    @DisplayName("FR-003 : l'administrateur reçoit le nombre de dépenses à valider")
    void adminReceivesPendingExpenses() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 50_000);
        record(treasurer, expense(cash, 12_000, "Cahiers", receipt(treasurer)));
        record(treasurer, expense(cash, 8_500, "Stylos", receipt(treasurer)));

        assertThat(counters(admin).get("pendingExpenses").asInt()).isEqualTo(2);
    }

    @Test
    @DisplayName("FR-003 : ni l'éditeur ni le trésorier ne reçoivent ce compteur")
    void othersDoNotReceivePendingExpenses() {
        var treasurer = openSession("TREASURER").browser();
        var editor = openSession("EDITOR").browser();
        var cash = account(treasurer, "Espèces", "CASH", 50_000);
        record(treasurer, expense(cash, 12_000, "Cahiers", receipt(treasurer)));

        assertThat(counters(editor).has("pendingExpenses")).isFalse();
        assertThat(counters(treasurer).has("pendingExpenses")).isFalse();
        assertThat(counters(treasurer).has("unreadMessages")).isFalse();
    }

    @Test
    @DisplayName("401 sans session")
    void requiresSession() {
        assertThat(browser().get("/api/admin/counters").status()).isEqualTo(401);
    }
}
