package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import mr.cjd.site.parametres.api.ParametresApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US4 : le nombre de champs obligatoires à compléter (FR-005). */
class CompteurTests extends ParametresIntegrationTest {

    @Autowired
    private ParametresApi parametres;

    @Test
    void leCompteurCompteLesChampsVidesEtLesReperes() {
        var admin = admin();
        assertThat(parametres.champsACompleter()).isEqualTo(15); // base vide : les 15 obligatoires

        assertStatut(enregistrer(admin, "don_bankily", "22334455"), HttpStatus.OK);
        assertThat(parametres.champsACompleter()).isEqualTo(14);

        // Un repère « […] saisi à la main » reste à compléter.
        assertStatut(enregistrer(admin, "recepisse", "[À CONFIRMER]"), HttpStatus.OK);
        assertThat(parametres.champsACompleter()).isEqualTo(14);

        // Les champs facultatifs ne comptent jamais, vides ou non.
        assertStatut(enregistrer(admin, "tel_secondaire", "33445566"), HttpStatus.OK);
        assertStatut(enregistrer(admin, "youtube", "youtube.com/@club"), HttpStatus.OK);
        assertThat(parametres.champsACompleter()).isEqualTo(14);

        // Vider un champ obligatoire le fait remonter.
        assertStatut(enregistrer(admin, "don_bankily", ""), HttpStatus.OK);
        assertThat(parametres.champsACompleter()).isEqualTo(15);
    }

    @Test
    void toutRenseigneDonneZero() {
        var valeurs = new LinkedHashMap<String, String>();
        valeurs.put("don_bankily", "22334455");
        valeurs.put("don_masrvi", "33445566");
        valeurs.put("don_beneficiaire", "Bénéficiaire de test");
        valeurs.put("tel_principal", "44556677");
        valeurs.put("email_public", "public@exemple.test");
        valeurs.put("siege_fr", "Siège de test");
        valeurs.put("siege_ar", "مقر");
        valeurs.put("nom_fr", "Nom de test");
        valeurs.put("nom_ar", "اسم");
        valeurs.put("recepisse", "RECEPISSE-TEST");
        valeurs.put("date_creation", "2025-03-14");
        valeurs.put("facebook", "facebook.com/test");
        valeurs.put("linkedin", "linkedin.com/company/test");
        valeurs.put("email_destinataire_messages", "messages@exemple.test");
        assertStatut(admin().put("/api/admin/parametres", lot(valeurs)), HttpStatus.OK);
        // Le logo est le dernier champ : on le renseigne directement en base (son téléversement est testé ailleurs).
        jdbc.update("update parametre set valeur = 'logo/test.png' where cle = 'logo'");

        assertThat(parametres.champsACompleter()).isZero();
    }

    @Test
    void laRouteResumeDonneLeCompteurAuxAdministrateursSeulement() {
        var admin = admin();
        assertStatut(enregistrer(admin, "don_bankily", "22334455"), HttpStatus.OK);

        var reponse = admin.get("/api/admin/parametres/resume");

        assertStatut(reponse, HttpStatus.OK);
        assertThat(reponse.corps()).isEqualTo("{\"champsACompleter\":14}");
        assertThat(navigateur().get("/api/admin/parametres/resume").statut()).isEqualTo(401);
        assertThat(sessionOuverte("EDITEUR")
                        .navigateur()
                        .get("/api/admin/parametres/resume")
                        .statut())
                .isEqualTo(403);
    }

    @Test
    void laReponseDEnregistrementDonneLeNouveauCompteur() {
        var reponse = enregistrer(admin(), "don_masrvi", "33445566");

        assertThat(reponse.corps()).contains("\"champsACompleter\":14");
    }
}
