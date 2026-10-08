package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import mr.cjd.site.auth.domaine.GestionUtilisateursService;
import mr.cjd.site.auth.domaine.StatutUtilisateur;
import mr.cjd.site.commun.ErreurApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** Désactivation, rôle, dernier administrateur, réactivation, journal (US3.3, US3.4, FR-007, FR-010). */
class GestionComptesTests extends AuthIntegrationTest {

    @Autowired
    private GestionUtilisateursService gestion;

    private static String desactiver() {
        return "{\"statut\":\"DESACTIVE\"}";
    }

    private String statut(UUID id) {
        return jdbc.queryForObject("select statut from utilisateur where id = ?", String.class, id);
    }

    @Test
    void desactiverUnCompteFermeSesSessions() throws InterruptedException {
        var admin = sessionOuverte("ADMIN");
        var editeur = sessionOuverte("EDITEUR");
        assertThat(editeur.navigateur().get("/api/auth/moi").statut()).isEqualTo(200);

        var reponse = admin.navigateur().patch("/api/admin/utilisateurs/" + editeur.id(), desactiver());

        assertThat(reponse.statut()).isEqualTo(200);
        assertThat(reponse.corps()).contains("\"statut\":\"DESACTIVE\"");
        // US3.3 : la session ouverte est fermée immédiatement.
        assertThat(editeur.navigateur().get("/api/auth/moi").statut()).isEqualTo(401);
        // Et il ne peut plus recevoir de lien de connexion : réponse neutre, aucun nouvel e-mail.
        var dejaRecus = mailpit.messagesPour(editeur.email()).size();
        assertThat(navigateur()
                        .post("/api/auth/lien", json("email", editeur.email()))
                        .statut())
                .isEqualTo(202);
        Thread.sleep(1500);
        assertThat(mailpit.messagesPour(editeur.email())).hasSize(dejaRecus);
    }

    @Test
    void onNePeutPasDesactiverLeDernierAdministrateur() {
        var admin = sessionOuverte("ADMIN");

        var reponse = admin.navigateur().patch("/api/admin/utilisateurs/" + admin.id(), desactiver());

        assertThat(reponse.statut()).isEqualTo(409);
        assertThat(reponse.corps()).contains("au moins un administrateur actif");
        assertThat(statut(admin.id())).isEqualTo("ACTIF");
        assertThat(admin.navigateur().get("/api/auth/moi").statut()).isEqualTo(200);
    }

    @Test
    void onNePeutPasRetrograderLeDernierAdministrateur() {
        var admin = sessionOuverte("ADMIN");

        var reponse = admin.navigateur().patch("/api/admin/utilisateurs/" + admin.id(), "{\"role\":\"EDITEUR\"}");

        assertThat(reponse.statut()).isEqualTo(409);
        assertThat(jdbc.queryForObject("select role from utilisateur where id = ?", String.class, admin.id()))
                .isEqualTo("ADMIN");
    }

    @Test
    void avecDeuxAdministrateursOnPeutEnRetrograderUn() {
        var admin = sessionOuverte("ADMIN");
        var autre = sessionOuverte("ADMIN");

        var reponse = admin.navigateur().patch("/api/admin/utilisateurs/" + autre.id(), "{\"role\":\"EDITEUR\"}");

        assertThat(reponse.statut()).isEqualTo(200);
        assertThat(reponse.corps()).contains("\"role\":\"EDITEUR\"");
        // Son rôle a changé : sa session est fermée pour qu'il se reconnecte avec le bon rôle.
        assertThat(autre.navigateur().get("/api/auth/moi").statut()).isEqualTo(401);
    }

    @Test
    void deuxDesactivationsSimultaneesLaissentUnAdministrateur() throws Exception {
        var a = creerUtilisateur(adresse(), "ADMIN", "ACTIF");
        var b = creerUtilisateur(adresse(), "ADMIN", "ACTIF");
        var barriere = new CyclicBarrier(2);
        var executeur = Executors.newFixedThreadPool(2);
        try {
            var taches = new ArrayList<java.util.concurrent.Future<Object>>();
            for (var cible : List.of(a, b)) {
                taches.add(executeur.submit(() -> {
                    barriere.await();
                    try {
                        gestion.modifier(a, cible, null, StatutUtilisateur.DESACTIVE);
                        return "ok";
                    } catch (ErreurApi e) {
                        return e.statut().value();
                    }
                }));
            }
            var resultats = new ArrayList<Object>();
            for (var tache : taches) {
                resultats.add(tache.get());
            }
            assertThat(resultats).containsExactlyInAnyOrder("ok", 409);
        } finally {
            executeur.shutdownNow();
        }
        assertThat(jdbc.queryForObject(
                        "select count(*) from utilisateur where role = 'ADMIN' and statut = 'ACTIF'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void reactiverUnCompte() {
        var admin = sessionOuverte("ADMIN");
        var editeur = sessionOuverte("EDITEUR"); // s'est déjà connecté : derniere_activite renseignée
        admin.navigateur().patch("/api/admin/utilisateurs/" + editeur.id(), desactiver());

        var reponse = admin.navigateur().patch("/api/admin/utilisateurs/" + editeur.id(), "{\"statut\":\"ACTIF\"}");

        assertThat(reponse.statut()).isEqualTo(200);
        assertThat(reponse.corps()).contains("\"statut\":\"ACTIF\"");
        assertThat(connecter(navigateur(), editeur.email()).statut()).isEqualTo(200);
    }

    @Test
    void reactiverUnCompteJamaisConnecteLeRemetAInvite() {
        var admin = sessionOuverte("ADMIN");
        var jamaisConnecte = creerUtilisateur(adresse(), "EDITEUR", "DESACTIVE");

        var reponse = admin.navigateur().patch("/api/admin/utilisateurs/" + jamaisConnecte, "{\"statut\":\"ACTIF\"}");

        assertThat(reponse.statut()).isEqualTo(200);
        assertThat(reponse.corps()).contains("\"statut\":\"INVITE\"");
    }

    @Test
    void reactiverUnCompteNonDesactiveDonne409() {
        var admin = sessionOuverte("ADMIN");
        var invite = creerUtilisateur(adresse(), "EDITEUR", "INVITE");

        assertThat(admin.navigateur()
                        .patch("/api/admin/utilisateurs/" + invite, "{\"statut\":\"ACTIF\"}")
                        .statut())
                .isEqualTo(409);
    }

    @Test
    void uneModificationVideOuInconnueEstRefusee() {
        var admin = sessionOuverte("ADMIN");
        var cible = creerUtilisateur(adresse(), "EDITEUR", "ACTIF");

        assertThat(admin.navigateur()
                        .patch("/api/admin/utilisateurs/" + cible, "{}")
                        .statut())
                .isEqualTo(400);
        assertThat(admin.navigateur()
                        .patch("/api/admin/utilisateurs/" + cible, "{\"statut\":\"INVITE\"}")
                        .statut())
                .isEqualTo(400);
        assertThat(admin.navigateur()
                        .patch("/api/admin/utilisateurs/" + UUID.randomUUID(), desactiver())
                        .statut())
                .isEqualTo(404);
    }

    @Test
    void chaqueActionSensibleEstJournalisee() {
        var admin = sessionOuverte("ADMIN");
        var invite = adresse();
        admin.navigateur().post("/api/admin/utilisateurs", invitation("Oumar Sow", invite, "EDITEUR"));
        var id = jdbc.queryForObject("select id from utilisateur where email = ?", UUID.class, invite);

        admin.navigateur().post("/api/admin/utilisateurs/" + id + "/invitation", "{}");
        admin.navigateur().patch("/api/admin/utilisateurs/" + id, "{\"role\":\"ADMIN\"}");
        admin.navigateur().patch("/api/admin/utilisateurs/" + id, desactiver());
        admin.navigateur().patch("/api/admin/utilisateurs/" + id, "{\"statut\":\"ACTIF\"}");

        var actions = jdbc.queryForList(
                "select action from journal where utilisateur_id = ? and action <> 'CONNEXION' order by id",
                String.class,
                admin.id());
        // FR-010 : invitation, renvoi, changement de rôle, désactivation, réactivation, tous attribués à l'acteur.
        assertThat(actions)
                .containsExactly("INVITATION", "RENVOI_INVITATION", "CHANGEMENT_ROLE", "DESACTIVATION", "REACTIVATION");
        assertThat(jdbc.queryForObject("select count(*) from journal where libelle like '%@%'", Integer.class))
                .as("aucune adresse e-mail dans le journal")
                .isZero();
    }

    @Test
    void uneInvitationEnAttenteNeRedevientPasValableApresDesactivationEtReactivation() {
        var admin = sessionOuverte("ADMIN");
        var invite = adresse();
        admin.navigateur().post("/api/admin/utilisateurs", invitation("Oumar Sow", invite, "EDITEUR"));
        var id = jdbc.queryForObject("select id from utilisateur where email = ?", UUID.class, invite);
        var ancien = mailpit.jeton(mailpit.attendre(invite, 1).get(0));

        admin.navigateur().patch("/api/admin/utilisateurs/" + id, desactiver());
        var reactivation = admin.navigateur().patch("/api/admin/utilisateurs/" + id, "{\"statut\":\"ACTIF\"}");

        // Jamais connecté : il redevient « Invité », mais l'ancien lien ne doit pas ressusciter.
        assertThat(reactivation.corps()).contains("\"statut\":\"INVITE\"");
        assertThat(navigateur().post("/api/auth/lien/" + ancien, "{}").statut()).isEqualTo(410);
        assertThat(jdbc.queryForObject(
                        "select count(*) from jeton_connexion where utilisateur_id = ?", Integer.class, id))
                .isZero();

        // L'administrateur renvoie une invitation : elle, fonctionne.
        admin.navigateur().post("/api/admin/utilisateurs/" + id + "/invitation", "{}");
        var nouveau = mailpit.jeton(mailpit.attendre(invite, 2).get(0));
        assertThat(navigateur().post("/api/auth/lien/" + nouveau, "{}").statut())
                .isEqualTo(200);
    }
}
