package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Scénarios d'acceptation de la user story 1 (spec.md). */
class LienMagiqueTests extends AuthIntegrationTest {

    @Test
    void unCompteActifRecoitUnLienDeConnexion() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");

        var reponse = navigateur().post("/api/auth/lien", json("email", email));

        assertThat(reponse.statut()).isEqualTo(202);
        var id = mailpit.attendre(email, 1).get(0);
        assertThat(mailpit.contenu(id)).contains("/connexion/lien/");
    }

    @Test
    void uneAdresseInconnueRecoitLaMemeReponseSansEmail() {
        var connue = adresse();
        var inconnue = adresse();
        creerUtilisateur(connue, "EDITEUR", "ACTIF");

        var pourConnue = navigateur().post("/api/auth/lien", json("email", connue));
        var pourInconnue = navigateur().post("/api/auth/lien", json("email", inconnue));

        // FR-003 : même statut, même corps, impossible de distinguer les deux cas.
        assertThat(pourInconnue.statut()).isEqualTo(pourConnue.statut()).isEqualTo(202);
        assertThat(pourInconnue.corps()).isEqualTo(pourConnue.corps());
        mailpit.attendre(connue, 1);
        mailpit.verifierAucun(inconnue);
    }

    @Test
    void unLienValideOuvreLaSessionEtEstJournalise() {
        var email = adresse();
        var id = creerUtilisateur(email, "ADMIN", "ACTIF");
        var navigateur = navigateur();

        var reponse = connecter(navigateur, email);

        assertThat(reponse.statut()).isEqualTo(200);
        assertThat(reponse.corps())
                .contains("\"destination\":\"TABLEAU_DE_BORD\"")
                .contains("\"role\":\"ADMIN\"");
        var moi = navigateur.get("/api/auth/moi");
        assertThat(moi.statut()).isEqualTo(200);
        assertThat(moi.corps()).contains(id.toString()).contains("\"initiales\":\"MD\"");
        assertThat(jdbc.queryForObject(
                        "select count(*) from journal where action = 'CONNEXION' and utilisateur_id = ?",
                        Integer.class,
                        id))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject("select derniere_activite from utilisateur where id = ?", Object.class, id))
                .isNotNull();
    }

    @Test
    void unLienDejaUtiliseEstRefuse() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        navigateur().post("/api/auth/lien", json("email", email));
        var jeton = mailpit.jeton(mailpit.attendre(email, 1).get(0));

        assertThat(navigateur().post("/api/auth/lien/" + jeton, "{}").statut()).isEqualTo(200);
        var seconde = navigateur().post("/api/auth/lien/" + jeton, "{}");

        assertThat(seconde.statut()).isEqualTo(410);
        assertThat(seconde.corps()).contains("Demandez un nouveau lien");
    }

    @Test
    void unLienExpireEstRefuse() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        navigateur().post("/api/auth/lien", json("email", email));
        var jeton = mailpit.jeton(mailpit.attendre(email, 1).get(0));

        jdbc.update("update jeton_connexion set expire_le = now() - interval '1 minute'");

        assertThat(navigateur().post("/api/auth/lien/" + jeton, "{}").statut()).isEqualTo(410);
    }

    @Test
    void unLienInconnuEstRefuse() {
        assertThat(navigateur().post("/api/auth/lien/" + "Z".repeat(43), "{}").statut())
                .isEqualTo(410);
    }

    @Test
    void leLienEstValable15MinutesEtLeJetonN_EstPasStockeEnClair() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        navigateur().post("/api/auth/lien", json("email", email));
        var jeton = mailpit.jeton(mailpit.attendre(email, 1).get(0));

        var dureeSecondes = jdbc.queryForObject(
                "select extract(epoch from (expire_le - created_at)) from jeton_connexion", Double.class);
        assertThat(dureeSecondes).isBetween(899.0, 901.0);
        assertThat(jdbc.queryForObject(
                        "select count(*) from jeton_connexion where jeton_hash = convert_to(?, 'UTF8')",
                        Integer.class,
                        jeton))
                .isZero();
    }
}
