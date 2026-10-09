package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-009 : enregistrement atomique ; clés inconnues ; auteur et date ; enregistrements simultanés. */
class EnregistrementLotTests extends ParametresIntegrationTest {

    @Test
    void unLotAvecUneErreurNEcritRien() {
        var valeurs = new LinkedHashMap<String, String>();
        valeurs.put("don_masrvi", "33445566"); // valide
        valeurs.put("don_bankily", "123"); // invalide
        valeurs.put("don_beneficiaire", "Club"); // valide

        var reponse = admin().put("/api/admin/parametres", lot(valeurs));

        assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(reponse.corps()).contains("\"champ\":\"don_bankily\"").doesNotContain("\"champ\":\"don_masrvi\"");
        assertThat(valeurEnBase("don_masrvi")).isNull();
        assertThat(valeurEnBase("don_beneficiaire")).isNull();
    }

    @Test
    void uneCleInconnueEstRefusee() {
        var reponse = enregistrer(admin(), "inconnue", "x");

        assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(reponse.corps()).contains("\"champ\":\"inconnue\"").contains("Paramètre inconnu");
    }

    @Test
    void laCleLogoEstRefuseeDansLePut() {
        var reponse = enregistrer(admin(), "logo", "logo/x.png");

        assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(reponse.corps()).contains("\"champ\":\"logo\"");
        assertThat(valeurEnBase("logo")).isNull();
    }

    @Test
    void lAdresseDuLogoVideNePasseJamaisParLeLot() {
        var admin = admin();
        jdbc.update("update parametre set valeur = 'logo/ancien.png' where cle = 'logo'");

        for (var vide : new String[] {"", null}) {
            var reponse = enregistrer(admin, "logo", vide);
            assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
            assertThat(reponse.corps()).contains("\"champ\":\"logo\"");
        }
        assertThat(valeurEnBase("logo")).isEqualTo("logo/ancien.png");
    }

    @Test
    void unLotVideEstRefuse() {
        assertStatut(admin().put("/api/admin/parametres", "{\"valeurs\":{}}"), HttpStatus.BAD_REQUEST);
    }

    @Test
    void lAuteurEtLaDateNeChangentQuePourLesClesReellementModifiees() {
        var session = sessionOuverte("ADMIN");
        assertStatut(enregistrer(session.navigateur(), "don_masrvi", "33445566"), HttpStatus.OK);
        var apres = jdbc.queryForMap("select modifie_par, modifie_le from parametre where cle = 'don_masrvi'");
        assertThat(apres.get("modifie_par")).isEqualTo(session.id());
        assertThat(apres.get("modifie_le")).isNotNull();
        assertThat(jdbc.queryForObject(
                        "select modifie_par from parametre where cle = 'don_bankily'", java.util.UUID.class))
                .isNull();

        // Même valeur (après normalisation) : rien ne change, y compris l'auteur.
        var autre = sessionOuverte("ADMIN");
        assertStatut(enregistrer(autre.navigateur(), "don_masrvi", "33 44 55 66"), HttpStatus.OK);
        assertThat(jdbc.queryForObject(
                        "select modifie_par from parametre where cle = 'don_masrvi'", java.util.UUID.class))
                .isEqualTo(session.id());
    }

    @Test
    void deuxEnregistrementsSimultanesLeDernierGagne() throws Exception {
        var a = admin();
        var b = admin();
        var barriere = new CyclicBarrier(2);
        var pool = Executors.newFixedThreadPool(2);
        try {
            var fa = pool.submit(() -> {
                barriere.await();
                return enregistrer(a, "tel_principal", "22000001");
            });
            var fb = pool.submit(() -> {
                barriere.await();
                return enregistrer(b, "tel_principal", "22000002");
            });
            assertStatut(fa.get(30, TimeUnit.SECONDS), HttpStatus.OK);
            assertStatut(fb.get(30, TimeUnit.SECONDS), HttpStatus.OK);
        } finally {
            pool.shutdownNow();
        }
        // Aucune erreur : la valeur finale est l'une des deux, la dernière validée.
        assertThat(valeurEnBase("tel_principal")).isIn("22000001", "22000002");
    }
}
