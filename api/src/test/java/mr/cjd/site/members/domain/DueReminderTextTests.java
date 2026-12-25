package mr.cjd.site.members.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import mr.cjd.site.common.Language;
import org.junit.jupiter.api.Test;

/** SPEC 014.3, FR-002 : signature et mois partiel du message de relance, dans les deux langues. */
class DueReminderTextTests {

    private static String text(Language language, String sender, String club, List<Integer> partial) {
        return DueMessages.reminder(language, "Moussa", sender, club, 700, 2025, List.of(0, 1), partial, null, null)
                .replace('\u00A0', ' ');
    }

    @Test
    void theMessageIsSignedByThePersonAndTheClub() {
        assertThat(text(Language.FR, "Awa", "C.J.D.", List.of())).startsWith("Bonjour Moussa, c'est Awa, du C.J.D.\n");
        assertThat(text(Language.FR, "Awa", null, List.of())).startsWith("Bonjour Moussa, c'est Awa.\n");
        assertThat(text(Language.FR, null, "Club", List.of())).startsWith("Bonjour Moussa, c'est le bureau du Club.\n");
        assertThat(text(Language.FR, null, null, List.of())).startsWith("Bonjour Moussa, c'est le bureau du club.\n");
        assertThat(text(Language.AR, "Awa", "Club", List.of())).contains("معك \u2068Awa\u2069 من \u2068Club\u2069.");
        assertThat(text(Language.AR, "Awa", null, List.of())).contains("معك \u2068Awa\u2069.");
        assertThat(text(Language.AR, null, null, List.of())).contains("معك مكتب النادي.");
    }

    @Test
    void aPartialMonthIsExplainedInBothLanguages() {
        assertThat(text(Language.FR, "Awa", "Club", List.of(1)))
                .contains("il reste 700 MRU", "ton versement pour octobre 2025");
        assertThat(text(Language.AR, "Awa", "Club", List.of(1)))
                .contains("المبلغ المتبقي \u2066700 MRU\u2069", "ما دفعته عن أكتوبر");
    }
}
