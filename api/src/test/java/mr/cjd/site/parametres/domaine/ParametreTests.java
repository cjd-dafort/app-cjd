package mr.cjd.site.parametres.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class ParametreTests {

    private static Parametre parametre(CleParametre cle, String valeur) {
        var p = new Parametre();
        ReflectionTestUtils.setField(p, "cle", cle.cle());
        ReflectionTestUtils.setField(p, "valeur", valeur);
        return p;
    }

    @Test
    void unChampObligatoireVideOuAuRepereEstACompleter() {
        for (var valeur : new String[] {null, "", "   ", "[À CONFIRMER]", " [NUMÉRO BANKILY] "}) {
            assertThat(parametre(CleParametre.DON_BANKILY, valeur).aCompleter())
                    .as("valeur : " + valeur)
                    .isTrue();
        }
    }

    @Test
    void unChampRenseigneNEstPasACompleter() {
        assertThat(parametre(CleParametre.DON_BANKILY, "22334455").aCompleter()).isFalse();
        assertThat(parametre(CleParametre.SIEGE_FR, "Dafort [quartier]").aCompleter())
                .isFalse();
    }

    @Test
    void unChampFacultatifNEstJamaisACompleter() {
        assertThat(parametre(CleParametre.YOUTUBE, null).aCompleter()).isFalse();
        assertThat(parametre(CleParametre.TEL_SECONDAIRE, "[À CONFIRMER]").aCompleter())
                .isFalse();
    }

    @Test
    void definirNeChangeLAuteurQueSiLaValeurChange() {
        var p = parametre(CleParametre.TEL_PRINCIPAL, "22334455");
        var acteur = UUID.randomUUID();

        assertThat(p.definir("22334455", acteur, Instant.EPOCH)).isFalse();
        assertThat(p.getModifiePar()).isNull();

        assertThat(p.definir("33445566", acteur, Instant.EPOCH)).isTrue();
        assertThat(p.getModifiePar()).isEqualTo(acteur);
        assertThat(p.getModifieLe()).isEqualTo(Instant.EPOCH);
    }
}
