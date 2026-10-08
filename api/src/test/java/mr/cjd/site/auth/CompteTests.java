package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;

/** Déconnexion, mot de passe et expiration des sessions (US4, FR-009). */
class CompteTests extends AuthIntegrationTest {

    private static final long TRENTE_JOURS_MS = 30L * 24 * 3600 * 1000;

    @Autowired
    private JdbcIndexedSessionRepository sessions;

    private int sessionsEnBase() {
        return jdbc.queryForObject("select count(*) from spring_session", Integer.class);
    }

    @Test
    void laDeconnexionDetruitLaSession() {
        var membre = sessionOuverte("EDITEUR");
        assertThat(sessionsEnBase()).isEqualTo(1);

        var reponse = membre.navigateur().post("/api/auth/deconnexion", "{}");

        assertThat(reponse.statut()).isEqualTo(204);
        assertThat(membre.navigateur().get("/api/auth/moi").statut()).isEqualTo(401);
        assertThat(sessionsEnBase()).as("la session est supprimée côté serveur").isZero();
    }

    @Test
    void laDeconnexionEffaceLeCookieDeSession() {
        var membre = sessionOuverte("EDITEUR");

        var reponse = membre.navigateur().post("/api/auth/deconnexion", "{}");

        assertThat(String.join(" | ", reponse.entetes().allValues("Set-Cookie")))
                .contains("SESSION=")
                .contains("Max-Age=0");
    }

    @Test
    void laDeconnexionExigeUneSession() {
        assertThat(navigateur().post("/api/auth/deconnexion", "{}").statut()).isEqualTo(401);
    }

    @Test
    void laDeconnexionNeFermeQueLaSessionCourante() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var telephone = navigateur();
        var ordinateur = navigateur();
        connecter(telephone, email);
        connecter(ordinateur, email);

        telephone.post("/api/auth/deconnexion", "{}");

        assertThat(telephone.get("/api/auth/moi").statut()).isEqualTo(401);
        assertThat(ordinateur.get("/api/auth/moi").statut()).isEqualTo(200);
    }

    @Test
    void changerLeMotDePasseFermeLesAutresSessions() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var telephone = navigateur();
        var ordinateur = navigateur();
        var tablette = navigateur();
        connecter(telephone, email);
        connecter(ordinateur, email);
        connecter(tablette, email);

        var reponse = ordinateur.put("/api/auth/moi/mot-de-passe", json("motDePasse", "nouveau-mot-de-passe"));

        assertThat(reponse.statut()).isEqualTo(204);
        // US4.2 : la session courante reste ouverte, les autres sont fermées.
        assertThat(ordinateur.get("/api/auth/moi").statut()).isEqualTo(200);
        assertThat(telephone.get("/api/auth/moi").statut()).isEqualTo(401);
        assertThat(tablette.get("/api/auth/moi").statut()).isEqualTo(401);
    }

    @Test
    void changerLeMotDePasseNeTouchePasLesSessionsDesAutresComptes() {
        var moi = sessionOuverte("EDITEUR");
        var autre = sessionOuverte("EDITEUR");

        moi.navigateur().put("/api/auth/moi/mot-de-passe", json("motDePasse", "nouveau-mot-de-passe"));

        assertThat(autre.navigateur().get("/api/auth/moi").statut()).isEqualTo(200);
    }

    @Test
    void laSessionExpireApresTrenteJoursDInactivite() {
        var membre = sessionOuverte("EDITEUR");
        // FR-009 : 30 jours d'inactivité maximale, réglés dans la configuration.
        assertThat(jdbc.queryForObject("select max_inactive_interval from spring_session", Integer.class))
                .isEqualTo(30 * 24 * 3600);

        reculerLesSessions(TRENTE_JOURS_MS + 60_000);

        assertThat(membre.navigateur().get("/api/auth/moi").statut()).isEqualTo(401);
        sessions.cleanUpExpiredSessions();
        assertThat(sessionsEnBase()).as("la session expirée est nettoyée").isZero();
    }

    @Test
    void uneSessionActiveDepuisVingtNeufJoursResteValide() {
        var membre = sessionOuverte("EDITEUR");

        reculerLesSessions(29L * 24 * 3600 * 1000);

        assertThat(membre.navigateur().get("/api/auth/moi").statut()).isEqualTo(200);
    }

    /** L'expiration est calculée par Spring Session à partir des dates en base, pas par le Clock de l'application. */
    private void reculerLesSessions(long millisecondes) {
        jdbc.update(
                "update spring_session set last_access_time = last_access_time - ?, expiry_time = expiry_time - ?",
                millisecondes,
                millisecondes);
    }
}
