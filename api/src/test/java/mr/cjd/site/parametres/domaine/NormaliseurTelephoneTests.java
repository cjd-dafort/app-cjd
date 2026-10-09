package mr.cjd.site.parametres.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NormaliseurTelephoneTests {

    private final NormaliseurTelephone normaliseur = new NormaliseurTelephone();

    private NormaliseurValeur.Resultat normaliser(String brut) {
        return normaliseur.normaliser(CleParametre.DON_BANKILY, brut);
    }

    @Test
    void retientLesHuitChiffresQuelleQueSoitLaPresentation() {
        for (var saisie : new String[] {
            "22334455",
            "22 33 44 55",
            "22-33-44-55",
            "22.33.44.55",
            "+222 22 33 44 55",
            "+22222334455",
            "222 22 33 44 55"
        }) {
            assertThat(normaliser(saisie).valeur()).as(saisie).isEqualTo("22334455");
        }
    }

    @Test
    void refuseUnNumeroQuiNAPasHuitChiffres() {
        for (var saisie : new String[] {
            "2233445", "223344556", "22 33 44", "+222 2233445", "0022222334455", "abcdefgh", "22a33445"
        }) {
            var resultat = normaliser(saisie);
            assertThat(resultat.estErreur()).as(saisie).isTrue();
            assertThat(resultat.erreur()).as(saisie).isEqualTo("Le numéro doit contenir 8 chiffres");
        }
    }

    @Test
    void refuseUnNumeroQuiNeCommencePasPar2Ou3Ou4() {
        for (var saisie : new String[] {"12345678", "52345678", "02345678", "92345678"}) {
            assertThat(normaliser(saisie).erreur()).as(saisie).isEqualTo("Le numéro doit commencer par 2, 3 ou 4");
        }
        for (var saisie : new String[] {"22345678", "33345678", "44345678"}) {
            assertThat(normaliser(saisie).estErreur()).as(saisie).isFalse();
        }
    }

    @Test
    void groupeParPairesEtLaisseLeResteTelQuel() {
        assertThat(NormaliseurTelephone.grouper("22334455")).isEqualTo("22 33 44 55");
        assertThat(NormaliseurTelephone.grouper(null)).isNull();
        assertThat(NormaliseurTelephone.grouper("abc")).isEqualTo("abc");
    }
}
