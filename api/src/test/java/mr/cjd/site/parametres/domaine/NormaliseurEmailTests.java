package mr.cjd.site.parametres.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NormaliseurEmailTests {

    private final NormaliseurEmail normaliseur = new NormaliseurEmail();

    private NormaliseurValeur.Resultat normaliser(String brut) {
        return normaliseur.normaliser(CleParametre.EMAIL_PUBLIC, brut);
    }

    @Test
    void metEnMinusculesEtRetireLesEspacesDeBord() {
        assertThat(normaliser("  Contact@Exemple.TEST ").valeur()).isEqualTo("contact@exemple.test");
        assertThat(normaliser("a.b+c@sous.exemple.test").valeur()).isEqualTo("a.b+c@sous.exemple.test");
    }

    @Test
    void refuseUneAdresseMalFormee() {
        for (var saisie : new String[] {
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
            var resultat = normaliser(saisie);
            assertThat(resultat.estErreur()).as(saisie).isTrue();
            assertThat(resultat.erreur()).as(saisie).isEqualTo("Adresse e-mail invalide");
        }
    }
}
