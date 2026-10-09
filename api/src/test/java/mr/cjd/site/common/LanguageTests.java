package mr.cjd.site.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class LanguageTests {

    @Test
    void acceptsFrAndArIgnoringCase() {
        assertThat(Language.since("fr")).isEqualTo(Language.FR);
        assertThat(Language.since("AR")).isEqualTo(Language.AR);
        assertThat(Language.since(" ar ")).isEqualTo(Language.AR);
        assertThat(Language.AR.code()).isEqualTo("ar");
    }

    @Test
    void rejectsMissingOrUnknownLanguage() {
        for (var code : new String[] {null, "", "en", "fr-FR"}) {
            assertThatThrownBy(() -> Language.since(code))
                    .isInstanceOfSatisfying(
                            ApiError.class, e -> assertThat(e.status()).isEqualTo(HttpStatus.BAD_REQUEST));
        }
    }
}
