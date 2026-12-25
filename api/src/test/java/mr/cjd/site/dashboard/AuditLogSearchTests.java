package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** SPEC 011.1, US2 et FR-017 : recherche dans la personne, l'action et le détail. */
class AuditLogSearchTests extends JournalIntegrationTest {

    private static String change(String field, String from, String to) {
        return "[{\"field\":\"%s\",\"from\":\"%s\",\"to\":\"%s\",\"masked\":false}]".formatted(field, from, to);
    }

    @Test
    @DisplayName("Majuscules, accents et voyelles arabes ignorés, dans les deux sens")
    void ignoresCaseAccentsAndArabicVowels() {
        var admin = admin();
        insert(null, "cash.category.updated", "Élève boursier");
        insert(null, "cash.category.updated", "النَّقل");

        assertThat(search(admin, "ELEVE")).containsExactly("Élève boursier");
        assertThat(search(admin, "élève")).containsExactly("Élève boursier");
        assertThat(search(admin, "النقل")).containsExactly("النَّقل");
        assertThat(search(admin, "النَّقْل")).containsExactly("النَّقل");
    }

    @Test
    @DisplayName("« 8500 » et « 8 500 » trouvent le même montant, espace insécable compris")
    void findsAmountWithOrWithoutSpaces() {
        var admin = admin();
        insert(null, "cash.account.created", "Espèces · 8\u00a0500\u00a0MRU");
        insert(null, "cash.account.created", "Banque · 500\u00a0MRU");

        for (var typed : new String[] {"8500", "8 500", "8\u00a0500", "8\u202f500 MRU"}) {
            assertThat(search(admin, typed)).as(typed).containsExactly("Espèces · 8\u00a0500\u00a0MRU");
        }
    }

    @Test
    @DisplayName("Plusieurs nombres dans la saisie restent des mots distincts")
    void findsSeveralNumbers() {
        var admin = admin();
        insert(null, "card.issued", "CJD-0009 · 2026-2027");
        insert(
                null,
                "cash.account.updated",
                "Caisse",
                change("solde", "8\u00a0500", "9\u00a0000"),
                at(2026, 12, 1, 9, 0));

        assertThat(search(admin, "CJD-0009 2026")).containsExactly("CJD-0009 · 2026-2027");
        assertThat(search(admin, "8500 9000")).containsExactly("Caisse");
        insert(null, "cash.account.created", "Banque · 8\u00a0500\u00a0MRU · 2026");
        assertThat(search(admin, "8 500 2026")).containsExactly("Banque · 8\u00a0500\u00a0MRU · 2026");
    }

    @Test
    @DisplayName("Personne, action et valeurs ; tous les mots doivent être présents")
    void searchesPersonActionAndValues() {
        var admin = admin();
        var fatoumata = person("Fatoumata N.", "ACTIVE");
        var oumar = person("Oumar Sow", "ACTIVE");
        insert(fatoumata, "ROLE_CHANGED", "Aminata", change("rôle", "Éditeur", "Trésorier"), at(2026, 12, 3, 9, 0));
        insert(oumar, "ROLE_CHANGED", "Boubou", change("rôle", "Trésorier", "Éditeur"), at(2026, 12, 2, 9, 0));
        insert(oumar, "card.revoked", "CJD-0009 · motif : erreur", null, at(2026, 12, 1, 9, 0));

        assertThat(search(admin, "fatoumata")).containsExactly("Aminata");
        assertThat(search(admin, "changé un rôle")).containsExactly("Aminata", "Boubou");
        assertThat(search(admin, "oumar role")).containsExactly("Boubou");
        assertThat(search(admin, "tresorier aminata")).containsExactly("Aminata");
        assertThat(search(admin, "révoqué")).containsExactly("CJD-0009 · motif : erreur");
        assertThat(search(admin, "fatoumata carte")).isEmpty();
        assertThat(search(admin, "Phrase du fil"))
                .as("un résultat a toujours une raison visible")
                .isEmpty();
    }

    @Test
    @DisplayName("« automatique » trouve les activités sans personne")
    void findsAutomaticActivities() {
        var admin = admin();
        insert(null, "messages.purged", "3 messages");
        insert(person("Oumar Sow", "ACTIVE"), "message.deleted", "Message");
        assertThat(search(admin, "automatique")).containsExactly("3 messages");
    }

    @Test
    @DisplayName("%, _ et \\ sont des caractères ordinaires")
    void wildcardsAreLiteral() {
        var admin = admin();
        insert(null, "x", "Remise 50% de juin");
        insert(null, "x", "fichier_final.jpg");
        insert(null, "x", "Remise 500 de juin");
        assertThat(search(admin, "50%")).containsExactly("Remise 50% de juin");
        assertThat(search(admin, "r_f")).containsExactly("fichier_final.jpg");
        assertThat(search(admin, "\\")).isEmpty();
        assertThat(search(admin, "' or 1=1 --")).isEmpty();
        assertThat(search(admin, "   ")).as("une recherche vide ne filtre rien").hasSize(3);
    }

    @Test
    @DisplayName("Personne, domaine, période et recherche se cumulent")
    void combinesAllFilters() {
        var admin = admin();
        UUID fatoumata = person("Fatoumata N.", "ACTIVE");
        UUID oumar = person("Oumar Sow", "ACTIVE");
        insert(fatoumata, "cash.account.created", "Bon · 8500", null, at(2026, 12, 10, 9, 0));
        insert(oumar, "cash.account.created", "Autre personne · 8500", null, at(2026, 12, 10, 9, 0));
        insert(fatoumata, "card.issued", "Autre domaine · 8500", null, at(2026, 12, 10, 9, 0));
        insert(fatoumata, "cash.account.created", "Autre période · 8500", null, at(2026, 10, 10, 9, 0));
        insert(fatoumata, "cash.account.created", "Autre montant · 9000", null, at(2026, 12, 10, 9, 0));

        var page = read(
                admin,
                "?from=2026-12-01&to=2026-12-31&domain=CASH&userId=" + fatoumata + "&q="
                        + URLEncoder.encode("8 500", StandardCharsets.UTF_8));

        assertThat(details(page)).containsExactly("Bon · 8500");
        assertThat(page.get("total").asInt()).isEqualTo(1);
    }
}
