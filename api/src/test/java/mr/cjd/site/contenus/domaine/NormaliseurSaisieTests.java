package mr.cjd.site.contenus.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NormaliseurSaisieTests {

    @Test
    void unESaisiEnDeuxCaracteresDevientUnESeul() {
        var decompose = "réussir"; // e + accent combinant
        var resultat = NormaliseurSaisie.normaliser(decompose);

        assertThat(resultat.valeur()).isEqualTo("réussir");
        assertThat(resultat.valeur().codePointCount(0, resultat.valeur().length()))
                .isEqualTo(7);
    }

    @Test
    void lesEspacesDeBordSontRetiresEtLesBlancsMultiplesReduits() {
        assertThat(NormaliseurSaisie.normaliser("  a \n b\t\tc ").valeur()).isEqualTo("a b c");
        assertThat(NormaliseurSaisie.normaliser("a  b").valeur()).isEqualTo("a b"); // espaces insécables
    }

    @Test
    void uneValeurVideOuBlancheDevientNull() {
        assertThat(NormaliseurSaisie.normaliser(null).valeur()).isNull();
        assertThat(NormaliseurSaisie.normaliser("").valeur()).isNull();
        assertThat(NormaliseurSaisie.normaliser("   \n ").valeur()).isNull();
        assertThat(NormaliseurSaisie.normaliser("   ").interdit()).isFalse();
    }

    @Test
    void lesCaracteresDeFormatageBidirectionnelInvisiblesSontRefuses() {
        for (var interdit : new String[] {"a‮b", "a‪b", "a⁦b", "a⁩b", "a\u0000b", "a\u0007b"}) {
            var resultat = NormaliseurSaisie.normaliser(interdit);
            assertThat(resultat.interdit()).as(interdit).isTrue();
            assertThat(resultat.valeur()).isNull();
        }
    }

    @Test
    void lesMarquesDeDirectionSimplesSontTolerees() {
        assertThat(NormaliseurSaisie.normaliser("نص‏").interdit()).isFalse();
    }

    @Test
    void laLongueurSeCompteEnPointsDeCode() {
        assertThat(NormaliseurSaisie.longueur(null)).isZero();
        assertThat(NormaliseurSaisie.longueur("réussir")).isEqualTo(7);
        assertThat(NormaliseurSaisie.longueur("😀")).isEqualTo(1); // un seul point de code hors plan de base
        // lettre arabe avec voyelle brève : deux points de code (comme le compteur de l'écran)
        assertThat(NormaliseurSaisie.longueur("بَ")).isEqualTo(2);
    }
}
