package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Cas limites de la spec : plusieurs liens, autre appareil, normalisation, limitation de débit. */
class LienMagiqueCasLimitesTests extends AuthIntegrationTest {

    @Test
    void seulLeDernierLienDemandeEstValable() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var navigateur = navigateur();
        navigateur.post("/api/auth/lien", json("email", email));
        mailpit.attendre(email, 1);
        navigateur.post("/api/auth/lien", json("email", email));
        var ids = mailpit.attendre(email, 2); // du plus récent au plus ancien
        var recent = mailpit.jeton(ids.get(0));
        var ancien = mailpit.jeton(ids.get(1));

        assertThat(navigateur().post("/api/auth/lien/" + ancien, "{}").statut()).isEqualTo(410);
        assertThat(navigateur().post("/api/auth/lien/" + recent, "{}").statut()).isEqualTo(200);
    }

    @Test
    void unLienEstAccepteSurUnAutreAppareil() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var ordinateur = navigateur();
        var telephone = navigateur();

        ordinateur.post("/api/auth/lien", json("email", email));
        var jeton = mailpit.jeton(mailpit.attendre(email, 1).get(0));

        // Clarification 1 : la session s'ouvre sur l'appareil qui ouvre le lien.
        assertThat(telephone.post("/api/auth/lien/" + jeton, "{}").statut()).isEqualTo(200);
        assertThat(telephone.get("/api/auth/moi").statut()).isEqualTo(200);
        assertThat(ordinateur.get("/api/auth/moi").statut()).isEqualTo(401);
    }

    @Test
    void lEmailEstNormalise() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");

        var saisie = "  " + email.toUpperCase() + " ";
        assertThat(navigateur().post("/api/auth/lien", json("email", saisie)).statut())
                .isEqualTo(202);

        assertThat(mailpit.attendre(email, 1)).hasSize(1);
    }

    @Test
    void troisDemandesParQuinzeMinutesMaximum() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        var navigateur = navigateur();

        for (int i = 0; i < 3; i++) {
            assertThat(navigateur.post("/api/auth/lien", json("email", email)).statut())
                    .isEqualTo(202);
        }
        var quatrieme = navigateur.post("/api/auth/lien", json("email", email));

        assertThat(quatrieme.statut()).isEqualTo(429);
        assertThat(quatrieme.entete("Retry-After")).isNotNull();
        // La limite vaut aussi pour une adresse inconnue : elle ne révèle rien sur l'existence du compte.
        var inconnue = adresse();
        for (int i = 0; i < 3; i++) {
            navigateur.post("/api/auth/lien", json("email", inconnue));
        }
        assertThat(navigateur.post("/api/auth/lien", json("email", inconnue)).statut())
                .isEqualTo(429);
    }

    @Test
    void unCompteInviteOuDesactiveRecoitLaReponseNeutreSansEmail() {
        var invite = adresse();
        var desactive = adresse();
        creerUtilisateur(invite, "EDITEUR", "INVITE");
        creerUtilisateur(desactive, "EDITEUR", "DESACTIVE");

        assertThat(navigateur().post("/api/auth/lien", json("email", invite)).statut())
                .isEqualTo(202);
        assertThat(navigateur().post("/api/auth/lien", json("email", desactive)).statut())
                .isEqualTo(202);

        mailpit.verifierAucun(invite);
        mailpit.verifierAucun(desactive);
    }

    @Test
    void unCompteDesactiveEntreLaDemandeEtLOuvertureNeSeConnectePas() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        navigateur().post("/api/auth/lien", json("email", email));
        var jeton = mailpit.jeton(mailpit.attendre(email, 1).get(0));

        jdbc.update("update utilisateur set statut = 'DESACTIVE' where email = ?", email);

        assertThat(navigateur().post("/api/auth/lien/" + jeton, "{}").statut()).isEqualTo(410);
    }
}
