package mr.cjd.site.settings.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class EmailNormalizerTests {

    private final EmailNormalizer normalizer = new EmailNormalizer();

    private ValueNormalizer.Result normalize(String raw) {
        return normalizer.normalize(SettingKey.EMAIL_PUBLIC, raw);
    }

    @Test
    void lowercasesAndTrimsWhitespace() {
        assertThat(normalize("  Contact@Exemple.TEST ").value()).isEqualTo("contact@exemple.test");
        assertThat(normalize("a.b+c@sous.exemple.test").value()).isEqualTo("a.b+c@sous.exemple.test");
    }

    @Test
    void rejectsMalformedAddress() {
        for (var input : new String[] {
            "sans-arobase",
            "@exemple.test",
            "a@",
            "a@exemple",
            "a b@exemple.test",
            "a@@exemple.test",
            "a@exemple..test",
            "a..b@exemple.test",
            ".a@exemple.test",
            "a.@exemple.test",
            "a@-exemple.test",
            "<a>@exemple.test",
            "a@exemple.test, b@exemple.test",
            "a".repeat(65) + "@exemple.test",
            "a@" + "b".repeat(250) + ".test"
        }) {
            var result = normalize(input);
            assertThat(result.isError()).as(input).isTrue();
            assertThat(result.error()).as(input).isEqualTo("Adresse e-mail invalide");
        }
    }
}
