package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Invitation et renvoi d'invitation par l'administrateur (US3.1, clarification 4). */
class InvitationTests extends AuthIntegrationTest {

    @Test
    void lAdministrateurInviteUnMembreAvecUnLienDeSeptJours() {
        var admin = sessionOuverte("ADMIN");
        var invite = adresse();

        var reponse = admin.navigateur().post("/api/admin/utilisateurs", invitation("Oumar Sow", invite, "EDITEUR"));

        assertThat(reponse.statut()).isEqualTo(201);
        assertThat(reponse.corps())
                .contains("\"statut\":\"INVITE\"")
                .contains("\"role\":\"EDITEUR\"")
                .contains("\"initiales\":\"OS\"")
                .doesNotContain("motDePasseHash");
        var id = mailpit.attendre(invite, 1).get(0);
        assertThat(mailpit.contenu(id)).contains("Invitation au backoffice").contains("7 jours");
        var dureeSecondes = jdbc.queryForObject(
                "select extract(epoch from (expire_le - created_at)) from jeton_connexion where type = 'INVITATION'",
                Double.class);
        assertThat(dureeSecondes).isBetween(7 * 86400.0 - 5, 7 * 86400.0 + 5);
        assertThat(jdbc.queryForObject(
                        "select count(*) from journal where action = 'INVITATION' and utilisateur_id = ?",
                        Integer.class,
                        admin.id()))
                .isEqualTo(1);
    }

    @Test
    void lInviteOuvreSonInvitationEtDevientActif() {
        var admin = sessionOuverte("ADMIN");
        var invite = adresse();
        admin.navigateur().post("/api/admin/utilisateurs", invitation("Oumar Sow", invite, "EDITEUR"));
        var jeton = mailpit.jeton(mailpit.attendre(invite, 1).get(0));

        var navigateurInvite = navigateur();
        var connexion = navigateurInvite.post("/api/auth/lien/" + jeton, "{}");

        assertThat(connexion.statut()).isEqualTo(200);
        assertThat(connexion.corps()).contains("\"role\":\"EDITEUR\"");
        assertThat(jdbc.queryForObject("select statut from utilisateur where email = ?", String.class, invite))
                .isEqualTo("ACTIF");
        assertThat(navigateurInvite.get("/api/auth/moi").statut()).isEqualTo(200);
    }

    @Test
    void uneAdresseDejaUtiliseeDonne409() {
        var admin = sessionOuverte("ADMIN");
        var existante = adresse();
        creerUtilisateur(existante, "EDITEUR", "ACTIF");

        var identique = admin.navigateur().post("/api/admin/utilisateurs", invitation("Autre", existante, "EDITEUR"));
        var autreCasse = admin.navigateur()
                .post("/api/admin/utilisateurs", invitation("Autre", " " + existante.toUpperCase(), "EDITEUR"));

        assertThat(identique.statut()).isEqualTo(409);
        assertThat(identique.corps()).contains("déjà utilisée");
        assertThat(autreCasse.statut()).isEqualTo(409);
        mailpit.verifierAucun(existante);
    }

    @Test
    void uneInvitationInvalideDonne400() {
        var admin = sessionOuverte("ADMIN");

        var reponse =
                admin.navigateur().post("/api/admin/utilisateurs", "{\"nom\":\"\",\"email\":\"pas-une-adresse\"}");

        assertThat(reponse.statut()).isEqualTo(400);
        assertThat(reponse.corps())
                .contains("Saisissez le nom du membre")
                .contains("Adresse e-mail invalide")
                .contains("Choisissez un rôle");
    }

    @Test
    void uneInvitationRenvoyeeAnnuleLAncienne() {
        var admin = sessionOuverte("ADMIN");
        var invite = adresse();
        var cree = admin.navigateur().post("/api/admin/utilisateurs", invitation("Oumar Sow", invite, "EDITEUR"));
        var idInvite = jdbc.queryForObject("select id from utilisateur where email = ?", String.class, invite);
        assertThat(cree.statut()).isEqualTo(201);
        var ancien = mailpit.jeton(mailpit.attendre(invite, 1).get(0));

        var renvoi = admin.navigateur().post("/api/admin/utilisateurs/" + idInvite + "/invitation", "{}");

        assertThat(renvoi.statut()).isEqualTo(204);
        var nouveau = mailpit.jeton(mailpit.attendre(invite, 2).get(0));
        assertThat(nouveau).isNotEqualTo(ancien);
        assertThat(navigateur().post("/api/auth/lien/" + ancien, "{}").statut()).isEqualTo(410);
        assertThat(navigateur().post("/api/auth/lien/" + nouveau, "{}").statut())
                .isEqualTo(200);
        assertThat(jdbc.queryForObject(
                        "select count(*) from journal where action = 'RENVOI_INVITATION'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void renvoyerSurUnCompteNonInviteDonne409() {
        var admin = sessionOuverte("ADMIN");
        var actif = creerUtilisateur(adresse(), "EDITEUR", "ACTIF");

        var reponse = admin.navigateur().post("/api/admin/utilisateurs/" + actif + "/invitation", "{}");

        assertThat(reponse.statut()).isEqualTo(409);
        assertThat(admin.navigateur()
                        .post("/api/admin/utilisateurs/" + java.util.UUID.randomUUID() + "/invitation", "{}")
                        .statut())
                .isEqualTo(404);
    }

    @Test
    void laListeAfficheNomEmailRoleMethodeEtDerniereActivite() {
        var admin = sessionOuverte("ADMIN");
        var avecMotDePasse = adresse();
        creerUtilisateur(avecMotDePasse, "EDITEUR", "ACTIF");
        definirMotDePasse(avecMotDePasse, "un-bon-mot-de-passe");
        creerUtilisateur(adresse(), "EDITEUR", "INVITE");

        var reponse = admin.navigateur().get("/api/admin/utilisateurs");

        assertThat(reponse.statut()).isEqualTo(200);
        assertThat(reponse.corps())
                .contains("\"email\":\"" + admin.email() + "\"")
                .contains("\"methodeConnexion\":\"MOT_DE_PASSE\"")
                .contains("\"methodeConnexion\":\"LIEN\"")
                .contains("\"statut\":\"INVITE\"")
                .contains("\"derniereActivite\"")
                .doesNotContain("motDePasseHash")
                .doesNotContain("mot_de_passe");
        // FR-008 : les administrateurs d'abord.
        assertThat(reponse.corps().indexOf("\"role\":\"ADMIN\""))
                .isLessThan(reponse.corps().indexOf("\"role\":\"EDITEUR\""));
    }

    @Test
    void uneInvitationNonOuverteExpireAuBoutDeSeptJoursEtLeCompteResteInvite() {
        var admin = sessionOuverte("ADMIN");
        var invite = adresse();
        admin.navigateur().post("/api/admin/utilisateurs", invitation("Oumar Sow", invite, "EDITEUR"));
        var idInvite = jdbc.queryForObject("select id from utilisateur where email = ?", String.class, invite);
        var ancien = mailpit.jeton(mailpit.attendre(invite, 1).get(0));

        // Sept jours et une minute plus tard : le lien a expiré.
        jdbc.update("update jeton_connexion set expire_le = now() - interval '1 minute' where type = 'INVITATION'");

        var tentative = navigateur().post("/api/auth/lien/" + ancien, "{}");
        assertThat(tentative.statut()).isEqualTo(410);
        assertThat(jdbc.queryForObject("select statut from utilisateur where email = ?", String.class, invite))
                .isEqualTo("INVITE");

        // L'administrateur renvoie l'invitation : le nouveau lien fonctionne.
        assertThat(admin.navigateur()
                        .post("/api/admin/utilisateurs/" + idInvite + "/invitation", "{}")
                        .statut())
                .isEqualTo(204);
        var nouveau = mailpit.jeton(mailpit.attendre(invite, 2).get(0));
        assertThat(navigateur().post("/api/auth/lien/" + nouveau, "{}").statut())
                .isEqualTo(200);
        assertThat(jdbc.queryForObject("select statut from utilisateur where email = ?", String.class, invite))
                .isEqualTo("ACTIF");
    }
}
