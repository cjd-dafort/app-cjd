package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** Recherche globale du tableau de bord (SPEC 030, FR-006), sur des membres. */
class DashboardSearchTests extends CardsIntegrationTest {

    private static final String SEARCH = "/api/admin/search?q=";

    @Test
    @DisplayName("Sans accents ni majuscules ; six résultats au plus, avec le total")
    void findsMembersWithoutAccents() {
        var treasurer = openSession("TREASURER").browser();
        for (int i = 0; i < 7; i++) {
            member(treasurer, "Éloïse Dupré " + i);
        }

        var found = json(expected(treasurer.get(SEARCH + "eloise+dupre"), HttpStatus.OK));

        assertThat(found.get("results")).hasSize(6);
        assertThat(found.get("total").asInt()).isEqualTo(7);
        assertThat(found.get("results").get(0).get("type").asString()).isEqualTo("MEMBER");
    }

    @Test
    @DisplayName("Le trésorier ne reçoit ni action ni actualité")
    void treasurerReceivesNoContent() {
        var editor = openSession("EDITOR").browser();
        var treasurer = openSession("TREASURER").browser();
        expected(
                editor.post(
                        "/api/admin/news",
                        "{\"title\":{\"fr\":\"Brouillon confidentiel\"},\"displayDate\":\"2026-08-24\"}"),
                HttpStatus.CREATED);

        assertThat(json(expected(editor.get(SEARCH + "confidentiel"), HttpStatus.OK))
                        .get("total")
                        .asInt())
                .isEqualTo(1);
        assertThat(json(expected(treasurer.get(SEARCH + "confidentiel"), HttpStatus.OK))
                        .get("total")
                        .asInt())
                .isZero();
    }

    @Test
    @DisplayName("L'éditeur ne reçoit aucun membre ; recherche vide refusée ; 401 sans session")
    void scopedByRole() {
        var treasurer = openSession("TREASURER").browser();
        var editor = openSession("EDITOR").browser();
        member(treasurer, "Aminata Sy");

        var forEditor = json(expected(editor.get(SEARCH + "aminata"), HttpStatus.OK));

        assertThat(forEditor.get("total").asInt()).isZero();
        assertThat(editor.get(SEARCH).status()).isEqualTo(400);
        assertThat(browser().get(SEARCH + "aminata").status()).isEqualTo(401);
    }
}
