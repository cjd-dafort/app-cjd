package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.team.domain.TeamValidation;
import org.junit.jupiter.api.Test;

class TeamValidationTests {

    private static String link(String raw) {
        var errors = new TeamValidation.Errors();
        var value = TeamValidation.link("link", raw, errors);
        return errors.empty() ? value : "ERROR";
    }

    @Test
    void acceptsHttpAndHttpsOnly() {
        assertThat(link("https://exemple.org/a?b=1")).isEqualTo("https://exemple.org/a?b=1");
        assertThat(link("HTTP://exemple.org")).isEqualTo("HTTP://exemple.org");
        assertThat(link("  ")).isNull();
        assertThat(link(null)).isNull();
        assertThat(link("javascript:alert(1)")).isEqualTo("ERROR");
        assertThat(link("data:text/html,x")).isEqualTo("ERROR");
        assertThat(link("//exemple.org")).isEqualTo("ERROR");
        assertThat(link("https://u:p@exemple.org")).isEqualTo("ERROR");
        assertThat(link("https://" + "a".repeat(300) + ".org")).isEqualTo("ERROR");
    }

    @Test
    void textsAreNormalizedAndCounted() {
        var errors = new TeamValidation.Errors();

        assertThat(TeamValidation.text("n", "  Cissé   Yamodou ", 80, errors)).isEqualTo("Cissé Yamodou");
        assertThat(TeamValidation.text("n", "x".repeat(81), 80, errors)).isNotNull();
        assertThat(errors.empty()).isFalse();
    }
}
