package mr.cjd.site.parametres.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NormaliseurUrlTests {

    private final NormaliseurUrl normaliseur = new NormaliseurUrl();

    private NormaliseurValeur.Resultat normaliser(CleParametre cle, String brut) {
        return normaliseur.normaliser(cle, brut);
    }

    @Test
    void completeLeSchemaManquant() {
        assertThat(normaliser(CleParametre.FACEBOOK, "facebook.com/profile.php?id=1")
                        .valeur())
                .isEqualTo("https://facebook.com/profile.php?id=1");
        assertThat(normaliser(CleParametre.LINKEDIN, "  www.linkedin.com/company/club  ")
                        .valeur())
                .isEqualTo("https://www.linkedin.com/company/club");
    }

    @Test
    void conserveHttpsEtPromeutHttp() {
        assertThat(normaliser(CleParametre.YOUTUBE, "https://youtu.be/abc").valeur())
                .isEqualTo("https://youtu.be/abc");
        // http est promu en https : le site ne rend en lien que les adresses https.
        assertThat(normaliser(CleParametre.YOUTUBE, "http://youtube.com/@club").valeur())
                .isEqualTo("https://youtube.com/@club");
    }

    @Test
    void refuseTouteAutreAdresse() {
        for (var saisie : new String[] {
            "javascript:alert(1)",
            "JAVASCRIPT:alert(1)",
            "data:text/html,x",
            "ftp://facebook.com/x",
            "mailto:a@b.test",
            "file:///etc/passwd",
            "https://",
            "facebook",
            "https://user:mdp@facebook.com/x",
            "face book.com",
            "https://facebook.com/" + "a".repeat(300)
        }) {
            var resultat = normaliser(CleParametre.FACEBOOK, saisie);
            assertThat(resultat.estErreur()).as(saisie).isTrue();
            assertThat(resultat.erreur()).as(saisie).isEqualTo("Adresse web invalide");
        }
    }

    @Test
    void avertitSansBloquerQuandLeDomaineNEstPasCeluiDuReseau() {
        var resultat = normaliser(CleParametre.LINKEDIN, "facebook.com/club");

        assertThat(resultat.estErreur()).isFalse();
        assertThat(resultat.valeur()).isEqualTo("https://facebook.com/club");
        assertThat(resultat.avertissement()).isEqualTo("Ce lien ne semble pas être une page LinkedIn");
    }

    @Test
    void neConfondPasUnDomaineQuiSeTermineParLeMemeTexte() {
        assertThat(normaliser(CleParametre.FACEBOOK, "https://notfacebook.com/x")
                        .avertissement())
                .isNotNull();
        assertThat(normaliser(CleParametre.FACEBOOK, "https://m.facebook.com/x").avertissement())
                .isNull();
        assertThat(normaliser(CleParametre.FACEBOOK, "https://fb.me/x").avertissement())
                .isNull();
    }
}
