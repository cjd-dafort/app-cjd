package mr.cjd.site.commun;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class LangueTests {

    @Test
    void accepteFrEtArSansTenirCompteDeLaCasse() {
        assertThat(Langue.depuis("fr")).isEqualTo(Langue.FR);
        assertThat(Langue.depuis("AR")).isEqualTo(Langue.AR);
        assertThat(Langue.depuis(" ar ")).isEqualTo(Langue.AR);
        assertThat(Langue.AR.code()).isEqualTo("ar");
    }

    @Test
    void refuseUneLangueAbsenteOuInconnue() {
        for (var code : new String[] {null, "", "en", "fr-FR"}) {
            assertThatThrownBy(() -> Langue.depuis(code))
                    .isInstanceOfSatisfying(
                            ErreurApi.class, e -> assertThat(e.statut()).isEqualTo(HttpStatus.BAD_REQUEST));
        }
    }
}
