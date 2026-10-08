package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** « Mot de passe oublié ? » (US2.4) et changement de mot de passe. */
class ReinitialisationTests extends AuthIntegrationTest {

    private static String motif(String email, String motif) {
        return "{\"email\":\"%s\",\"motif\":\"%s\"}".formatted(email, motif);
    }

    @Test
    void leLienDeReinitialisationAmeneAuChangementDeMotDePasse() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        definirMotDePasse(email, "ancien-mot-de-passe");
        var navigateur = navigateur();

        assertThat(navigateur
                        .post("/api/auth/lien", motif(email, "REINITIALISATION"))
                        .statut())
                .isEqualTo(202);
        var id = mailpit.attendre(email, 1).get(0);
        assertThat(mailpit.contenu(id)).contains("Réinitialisation de votre mot de passe");
        var connexion = navigateur.post("/api/auth/lien/" + mailpit.jeton(id), "{}");

        assertThat(connexion.statut()).isEqualTo(200);
        assertThat(connexion.corps()).contains("\"destination\":\"MOT_DE_PASSE\"");

        // La personne est connectée : elle choisit un nouveau mot de passe, ancien refusé, nouveau accepté.
        assertThat(navigateur
                        .put("/api/auth/moi/mot-de-passe", json("motDePasse", "nouveau-mot-de-passe"))
                        .statut())
                .isEqualTo(204);
        assertThat(navigateur()
                        .post("/api/auth/connexion", identifiants(email, "ancien-mot-de-passe"))
                        .statut())
                .isEqualTo(401);
        assertThat(navigateur()
                        .post("/api/auth/connexion", identifiants(email, "nouveau-mot-de-passe"))
                        .statut())
                .isEqualTo(200);
        assertThat(jdbc.queryForObject(
                        "select count(*) from journal where action = 'CHANGEMENT_MOT_DE_PASSE'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void lesLiensDeConnexionEtDeReinitialisationSontIndependants() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var navigateur = navigateur();
        navigateur.post("/api/auth/lien", json("email", email));
        mailpit.attendre(email, 1);
        navigateur.post("/api/auth/lien", motif(email, "REINITIALISATION"));
        var ids = mailpit.attendre(email, 2);

        // Demander une réinitialisation n'annule pas le lien de connexion déjà envoyé (types distincts).
        var types = jdbc.queryForList("select type from jeton_connexion order by type", String.class);
        assertThat(types).containsExactly("CONNEXION", "REINITIALISATION");
        assertThat(ids).hasSize(2);
    }

    @Test
    void unMotDePasseDeMoinsDeDixCaracteresEstRefuse() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var navigateur = navigateur();
        connecter(navigateur, email);

        var reponse = navigateur.put("/api/auth/moi/mot-de-passe", json("motDePasse", "court"));

        assertThat(reponse.statut()).isEqualTo(400);
        assertThat(reponse.corps()).contains("au moins 10 caractères").contains("\"champ\":\"motDePasse\"");
        assertThat(jdbc.queryForObject(
                        "select mot_de_passe_hash from utilisateur where email = ?", String.class, email))
                .isNull();
    }

    @Test
    void dixCaracteresSuffisent() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var navigateur = navigateur();
        connecter(navigateur, email);

        assertThat(navigateur
                        .put("/api/auth/moi/mot-de-passe", json("motDePasse", "0123456789"))
                        .statut())
                .isEqualTo(204);
        assertThat(jdbc.queryForObject(
                        "select mot_de_passe_hash from utilisateur where email = ?", String.class, email))
                .startsWith("{argon2}");
    }

    @Test
    void changerLeMotDePasseExigeUneSession() {
        assertThat(navigateur()
                        .put("/api/auth/moi/mot-de-passe", json("motDePasse", "nouveau-mot-de-passe"))
                        .statut())
                .isEqualTo(401);
    }

    @Test
    void unMotifInconnuDonne400() {
        assertThat(navigateur()
                        .post("/api/auth/lien", motif(adresse(), "AUTRE"))
                        .statut())
                .isEqualTo(400);
    }

    @Test
    void ouvrirUnLienDeReinitialisationFermeLesAutresSessionsSansAttendreLeNouveauMotDePasse() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var telephone = navigateur();
        var ordinateur = navigateur();
        connecter(telephone, email);
        connecter(ordinateur, email);

        var nouvelAppareil = navigateur();
        nouvelAppareil.post("/api/auth/lien", motif(email, "REINITIALISATION"));
        var jeton = mailpit.jeton(mailpit.attendre(email, 3).get(0));
        var connexion = nouvelAppareil.post("/api/auth/lien/" + jeton, "{}");

        // La personne n'a pas encore choisi de mot de passe (elle peut fermer la page) : les anciens appareils
        // sont déjà déconnectés, et le nouveau est connecté.
        assertThat(connexion.corps()).contains("\"destination\":\"MOT_DE_PASSE\"");
        assertThat(nouvelAppareil.get("/api/auth/moi").statut()).isEqualTo(200);
        assertThat(telephone.get("/api/auth/moi").statut()).isEqualTo(401);
        assertThat(ordinateur.get("/api/auth/moi").statut()).isEqualTo(401);
    }
}
