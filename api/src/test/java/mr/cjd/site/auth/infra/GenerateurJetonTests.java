package mr.cjd.site.auth.infra;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import org.junit.jupiter.api.Test;

class GenerateurJetonTests {

    private final GenerateurJeton generateur = new GenerateurJeton();

    @Test
    void unJetonFaitQuaranteTroisCaracteresBase64urlSansRemplissage() {
        assertThat(generateur.generer()).matches("[A-Za-z0-9_-]{43}");
    }

    @Test
    void lesJetonsSontDifferents() {
        var jetons = new HashSet<String>();
        for (int i = 0; i < 1000; i++) {
            jetons.add(generateur.generer());
        }
        assertThat(jetons).hasSize(1000);
    }

    @Test
    void leHashFaitTrenteDeuxOctetsEstStableEtDifferentDuJeton() {
        var jeton = generateur.generer();
        assertThat(generateur.hacher(jeton)).hasSize(32).isEqualTo(generateur.hacher(jeton));
        assertThat(generateur.hacher(jeton)).isNotEqualTo(generateur.hacher(generateur.generer()));
    }
}
