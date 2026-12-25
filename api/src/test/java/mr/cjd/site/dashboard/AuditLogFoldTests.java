package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.dashboard.domain.SearchFold;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** R-04 : le repli Java (noms, phrases, saisie) et la fonction SQL {@code audit_fold} donnent le même texte. */
class AuditLogFoldTests extends AuthIntegrationTest {

    @Test
    @DisplayName("Même résultat en Java et en SQL")
    void javaAndSqlAgree() {
        for (var text : List.of(
                "Élève BOURSIER, ça où Œuvre",
                "s’est connecté",
                "8 500 MRU",
                "8\u00a0500 et 1\u202f250\u202f000",
                "CJD-0009 2026",
                "النَّقْل والمدرسة ١٢٣",
                "آدم إبراهيم أحمد",
                "a\tb\n12  34",
                "İstanbul",
                "50%_\\")) {
            assertThat(SearchFold.fold(text))
                    .as(text)
                    .isEqualTo(jdbc.queryForObject("select audit_fold(?)", String.class, text));
        }
    }

    @Test
    @DisplayName("Saisie : seuls les groupes de milliers sont recollés")
    void splitsInput() {
        assertThat(SearchFold.words("8 500")).containsExactly("8500");
        assertThat(SearchFold.words("1 250 000 MRU")).containsExactly("1250000", "mru");
        assertThat(SearchFold.words("CJD-0009 2026")).containsExactly("cjd-0009", "2026");
        assertThat(SearchFold.words("8500 9000")).containsExactly("8500", "9000");
        assertThat(SearchFold.words("8 500 2026")).containsExactly("8500", "2026");
        assertThat(SearchFold.words(" ")).isEmpty();
        assertThat(SearchFold.words(null)).isEmpty();
    }
}
