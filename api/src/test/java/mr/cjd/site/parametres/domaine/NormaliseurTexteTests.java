package mr.cjd.site.parametres.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NormaliseurTexteTests {

    private final NormaliseurTexte normaliseur = new NormaliseurTexte();

    @Test
    void retireLesEspacesDeBord() {
        assertThat(normaliser(CleParametre.DON_BENEFICIAIRE, "  Club  ").valeur())
                .isEqualTo("Club");
    }

    @Test
    void refuseUnTexteDePlusDe200Caracteres() {
        var resultat = normaliser(CleParametre.DON_BENEFICIAIRE, "a".repeat(201));
        assertThat(resultat.erreur()).isEqualTo("Texte trop long (200 caractères maximum)");
        assertThat(normaliser(CleParametre.DON_BENEFICIAIRE, "a".repeat(200)).estErreur())
                .isFalse();
    }

    @Test
    void accepteJusqua300CaracteresPourLeSiege() {
        assertThat(normaliser(CleParametre.SIEGE_FR, "a".repeat(300)).estErreur())
                .isFalse();
        assertThat(normaliser(CleParametre.SIEGE_AR, "a".repeat(301)).erreur())
                .isEqualTo("Texte trop long (300 caractères maximum)");
    }

    @Test
    void refuseLesCaracteresDeControle() {
        for (var saisie : new String[] {"ligne1\nligne2", "a\tb", "a\u0000b", "a\rb"}) {
            assertThat(normaliser(CleParametre.SIEGE_FR, saisie).erreur())
                    .as(saisie)
                    .isEqualTo("Le texte contient des caractères non autorisés");
        }
    }

    private NormaliseurValeur.Resultat normaliser(CleParametre cle, String brut) {
        return normaliseur.normaliser(cle, brut);
    }
}
