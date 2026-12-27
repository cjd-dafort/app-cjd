package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Tableau de bord : cartes à générer (SPEC 030). */
class DashboardCardsTests extends CardsIntegrationTest {

    private static int toGenerate(JsonNode dashboard) {
        for (var item : dashboard.get("todo")) {
            if (item.get("type").asString().equals("CARDS_TO_GENERATE")) {
                return item.get("count").asInt();
            }
        }
        return 0;
    }

    @Test
    @DisplayName("Un membre éligible sans carte est à générer ; la tâche disparaît ensuite ; rien pour l'éditeur")
    void eligibleMemberWithoutCard() {
        var admin = openSession("ADMIN").browser();
        var editor = openSession("EDITOR").browser();
        var member = eligibleMember(admin, "Membre exonéré");

        assertThat(toGenerate(json(expected(admin.get("/api/admin/dashboard"), HttpStatus.OK))))
                .isEqualTo(1);
        assertThat(toGenerate(json(expected(editor.get("/api/admin/dashboard"), HttpStatus.OK))))
                .isZero();

        generated(admin, member);

        assertThat(toGenerate(json(expected(admin.get("/api/admin/dashboard"), HttpStatus.OK))))
                .isZero();
    }
}
