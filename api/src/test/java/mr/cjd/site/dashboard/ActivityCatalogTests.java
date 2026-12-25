package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.TreeSet;
import java.util.regex.Pattern;
import mr.cjd.site.dashboard.domain.ActivityCatalog;
import mr.cjd.site.dashboard.domain.ActivityDomain;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Catalogue des activités (SPEC 011.1, SC-007) : aucun type d'activité du code n'y manque. */
class ActivityCatalogTests {

    /**
     * Littéral ayant la forme d'un code d'activité : préfixe d'un module puis « .verbe », ou code des comptes. Les
     * autres littéraux à points sont des champs, des clés de configuration ou des domaines.
     */
    private static final Pattern CODE = Pattern.compile("\"((?:action|news|hero|findings|about|board-member|partner"
            + "|audience|media|messages?|cash|member|due|card|report|grant|transparency|audit-log)(?:\\.[a-z]+(?:-[a-z]+)*)+"
            + "|LOGIN|INVITATION(?:_[A-Z]+)*|ROLE_CHANGED|ACCOUNT_[A-Z_]+|SESSIONS_[A-Z_]+|PASSWORD_CHANGED"
            + "|SETTING_[A-Z_]+)\"");

    @Test
    @DisplayName("Tout code d'activité des sources a une phrase et un domaine")
    void everyCodeOfTheSourcesIsKnown() throws IOException {
        var found = new TreeSet<String>();
        try (var files = Files.walk(Path.of("src/main/java"))) {
            for (var file : files.filter(f -> f.toString().endsWith(".java")).toList()) {
                if (!file.endsWith("ActivityCatalog.java")) {
                    CODE.matcher(Files.readString(file))
                            .results()
                            .map(r -> r.group(1))
                            .forEach(found::add);
                }
            }
        }
        assertThat(found).as("le relevé des sources fonctionne").contains("action.saved", "ROLE_CHANGED");
        assertThat(ActivityCatalog.codes()).containsAll(found);
    }

    @Test
    @DisplayName("Phrases en français, sans code technique, et un domaine autre que « Autre »")
    void phrasesAreReadable() {
        assertThat(ActivityCatalog.codes()).allSatisfy(code -> {
            var entry = ActivityCatalog.of(code);
            assertThat(entry.domain()).isNotEqualTo(ActivityDomain.OTHER);
            assertThat(entry.phrase()).matches("(a|s’est) .+").doesNotContain(code, "_");
        });
    }

    @Test
    @DisplayName("Code inconnu : domaine « Autre », jamais masqué")
    void unknownCodeFallsBack() {
        assertThat(ActivityCatalog.of("future.thing").domain()).isEqualTo(ActivityDomain.OTHER);
        assertThat(ActivityCatalog.of("future.thing").phrase()).isEqualTo("a effectué une action");
        assertThat(ActivityCatalog.codes(ActivityDomain.OTHER)).isEmpty();
    }
}
