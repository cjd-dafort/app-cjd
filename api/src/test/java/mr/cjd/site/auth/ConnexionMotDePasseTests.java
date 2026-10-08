package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Scénarios d'acceptation de la user story 2 : connexion par e-mail et mot de passe. */
class ConnexionMotDePasseTests extends AuthIntegrationTest {

    private static final String MOT_DE_PASSE = "un-bon-mot-de-passe";

    private String compteAvecMotDePasse(String statut) {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", statut);
        definirMotDePasse(email, MOT_DE_PASSE);
        return email;
    }

    @Test
    void lesBonsIdentifiantsOuvrentLaSession() {
        var email = compteAvecMotDePasse("ACTIF");
        var navigateur = navigateur();

        var reponse = navigateur.post("/api/auth/connexion", identifiants(email, MOT_DE_PASSE));

        assertThat(reponse.statut()).isEqualTo(200);
        assertThat(reponse.corps())
                .contains("\"destination\":\"TABLEAU_DE_BORD\"")
                .contains("\"aMotDePasse\":true");
        assertThat(navigateur.get("/api/auth/moi").statut()).isEqualTo(200);
        assertThat(jdbc.queryForObject(
                        "select count(*) from journal where action = 'CONNEXION' and libelle = 'Connexion par mot de passe'",
                        Integer.class))
                .isEqualTo(1);
    }

    @Test
    void lAdresseEstNormaliseeALaConnexion() {
        var email = compteAvecMotDePasse("ACTIF");

        var reponse =
                navigateur().post("/api/auth/connexion", identifiants("  " + email.toUpperCase() + " ", MOT_DE_PASSE));

        assertThat(reponse.statut()).isEqualTo(200);
    }

    @Test
    void desIdentifiantsIncorrectsDonnentUnMessageUnique() {
        var connue = compteAvecMotDePasse("ACTIF");
        var sansMotDePasse = adresse();
        creerUtilisateur(sansMotDePasse, "EDITEUR", "ACTIF");

        var mauvaisMotDePasse = navigateur().post("/api/auth/connexion", identifiants(connue, "mauvais-mot-de-passe"));
        var adresseInconnue = navigateur().post("/api/auth/connexion", identifiants(adresse(), MOT_DE_PASSE));
        var compteSansMotDePasse = navigateur().post("/api/auth/connexion", identifiants(sansMotDePasse, MOT_DE_PASSE));

        // US2.2 / FR-003 : même statut, même message, impossible de savoir lequel des deux est faux.
        for (var reponse : new ClientHttp.Reponse[] {mauvaisMotDePasse, adresseInconnue, compteSansMotDePasse}) {
            assertThat(reponse.statut()).isEqualTo(401);
            assertThat(reponse.corps()).contains("E-mail ou mot de passe incorrect");
        }
        assertThat(adresseInconnue.corps()).isEqualTo(mauvaisMotDePasse.corps());
        assertThat(compteSansMotDePasse.corps()).isEqualTo(mauvaisMotDePasse.corps());
    }

    @Test
    void unCompteInviteOuDesactiveNePeutPasSeConnecterParMotDePasse() {
        var invite = compteAvecMotDePasse("INVITE");
        var desactive = compteAvecMotDePasse("DESACTIVE");

        assertThat(navigateur()
                        .post("/api/auth/connexion", identifiants(invite, MOT_DE_PASSE))
                        .statut())
                .isEqualTo(401);
        assertThat(navigateur()
                        .post("/api/auth/connexion", identifiants(desactive, MOT_DE_PASSE))
                        .statut())
                .isEqualTo(401);
    }

    @Test
    void cinqEchecsBloquentLaConnexionQuinzeMinutesPourLAdresse() {
        var email = compteAvecMotDePasse("ACTIF");
        var navigateur = navigateur();
        for (int i = 0; i < 5; i++) {
            assertThat(navigateur
                            .post("/api/auth/connexion", identifiants(email, "mauvais-" + i))
                            .statut())
                    .isEqualTo(401);
        }

        // Même avec le bon mot de passe, la 6ᵉ tentative est refusée (US2.3).
        var refus = navigateur.post("/api/auth/connexion", identifiants(email, MOT_DE_PASSE));
        assertThat(refus.statut()).isEqualTo(429);
        assertThat(Long.parseLong(refus.entete("Retry-After"))).isBetween(1L, 900L);
    }

    @Test
    void cinqEchecsDepuisLaMemeIpBloquentAussiUneAutreAdresse() {
        var navigateur = navigateur();
        for (int i = 0; i < 5; i++) {
            navigateur.post("/api/auth/connexion", identifiants(adresse(), "mauvais-" + i));
        }
        var autre = compteAvecMotDePasse("ACTIF");

        assertThat(navigateur
                        .post("/api/auth/connexion", identifiants(autre, MOT_DE_PASSE))
                        .statut())
                .isEqualTo(429);
    }

    @Test
    void desChampsVidesDonnentUneErreurDeValidation() {
        var reponse = navigateur().post("/api/auth/connexion", identifiants("", ""));
        assertThat(reponse.statut()).isEqualTo(400);
        assertThat(reponse.corps()).contains("Saisissez votre mot de passe");
    }

    @Test
    void leLimiteurVoitLAdresseDuVisiteurDerriereLeProxyEtPasCelleDuProxy() {
        // En production, l'API ne voit que Caddy : sans lecture de X-Forwarded-For, tous les visiteurs partageraient
        // le même compteur « IP » et une seule personne pourrait bloquer la connexion de tout le monde.
        var membre = compteAvecMotDePasse("ACTIF");
        var attaquant = navigateur().depuisIp("203.0.113.10");
        for (int i = 0; i < 5; i++) {
            assertThat(attaquant
                            .post("/api/auth/connexion", identifiants(adresse(), "mauvais-" + i))
                            .statut())
                    .isEqualTo(401);
        }
        assertThat(attaquant
                        .post("/api/auth/connexion", identifiants(adresse(), "encore"))
                        .statut())
                .isEqualTo(429);

        var autreVisiteur = navigateur().depuisIp("203.0.113.20");
        assertThat(autreVisiteur
                        .post("/api/auth/connexion", identifiants(membre, MOT_DE_PASSE))
                        .statut())
                .as("un autre visiteur n'est pas bloqué par l'attaquant")
                .isEqualTo(200);
    }
}
