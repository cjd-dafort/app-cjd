package mr.cjd.site.commun;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;

class SecuriteConfigTests extends AuthIntegrationTest {

    @Test
    void uneRouteAdminSansSessionRepond401EnProblemJson() {
        var reponse = navigateur().get("/api/admin/test-reserve");
        assertThat(reponse.statut()).isEqualTo(401);
        assertThat(reponse.entete("Content-Type")).contains("application/problem+json");
    }

    @Test
    void unEditeurConnecteRecoit403SurUneRouteReservee() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var navigateur = navigateur();
        assertThat(connecter(navigateur, email).statut()).isEqualTo(200);

        var reponse = navigateur.get("/api/admin/test-reserve");
        assertThat(reponse.statut()).isEqualTo(403);
        assertThat(reponse.corps()).contains("Accès réservé aux administrateurs");
    }

    @Test
    void unAdministrateurConnectePasseSurUneRouteReservee() {
        var email = adresse();
        creerUtilisateur(email, "ADMIN", "ACTIF");
        var navigateur = navigateur();
        connecter(navigateur, email);

        assertThat(navigateur.get("/api/admin/test-reserve").statut()).isEqualTo(200);
    }

    @Test
    void moiSansSessionRepond401MaisPoseLeCookieCsrf() {
        var navigateur = navigateur();
        var reponse = navigateur.get("/api/auth/moi");
        assertThat(reponse.statut()).isEqualTo(401);
        assertThat(navigateur.cookie("XSRF-TOKEN")).isNotBlank();
    }

    @Test
    void uneRequeteSansSessionNeCreeAucuneSessionEnBase() {
        var navigateur = navigateur();
        navigateur.get("/api/admin/utilisateurs");
        navigateur.get("/api/auth/moi");
        navigateur.post("/api/auth/lien", json("email", adresse()));

        assertThat(jdbc.queryForObject("select count(*) from spring_session", Integer.class))
                .isZero();
        assertThat(navigateur.cookie("SESSION")).isNull();
    }

    @Test
    void uneEcritureSansJetonCsrfEstRefusee() {
        assertThat(navigateur()
                        .postSansCsrf("/api/auth/lien", json("email", adresse()))
                        .statut())
                .isEqualTo(403);
    }

    @Test
    void laSessionEstUnCookieHttpOnlyLax() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var navigateur = navigateur();
        navigateur.post("/api/auth/lien", json("email", email));
        var reponse = navigateur.post(
                "/api/auth/lien/" + mailpit.jeton(mailpit.attendre(email, 1).get(0)), "{}");

        assertThat(reponse.statut()).isEqualTo(200);
        var cookies = String.join(" | ", reponse.entetes().allValues("Set-Cookie"));
        assertThat(cookies).contains("SESSION=").contains("HttpOnly").contains("SameSite=Lax");
    }
}
