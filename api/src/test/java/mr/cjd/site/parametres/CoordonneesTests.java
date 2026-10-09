package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US2 : coordonnées, identité et réseaux (scénarios 1 à 4), FR-003, FR-008, FR-012, SC-002. */
class CoordonneesTests extends ParametresIntegrationTest {

    @Test
    void lePremierTelephoneEstExposeALApiPublique() {
        assertStatut(enregistrer(admin(), "tel_principal", "+222 49 44 58 21"), HttpStatus.OK);

        assertThat(publics("fr").corps())
                .contains("\"tel_principal\":{\"valeur\":\"49445821\",\"affichage\":\"49 44 58 21\"}");
    }

    @Test
    void youtubeVideEstAbsentDeLApiPublique() {
        var admin = admin();
        assertThat(publics("fr").corps()).doesNotContain("youtube");

        assertStatut(enregistrer(admin, "youtube", "youtube.com/@club"), HttpStatus.OK);
        assertThat(publics("fr").corps()).contains("\"youtube\":{\"valeur\":\"https://youtube.com/@club\"}");

        assertStatut(enregistrer(admin, "youtube", ""), HttpStatus.OK);
        assertThat(publics("fr").corps()).doesNotContain("youtube");
        assertThat(valeurEnBase("youtube")).isNull();
    }

    @Test
    void unChampObligatoireVideAfficheSonRepere() {
        assertThat(publics("fr").corps()).contains("\"email_public\":{\"repere\":\"[E-MAIL PUBLIC]\"}");

        assertStatut(enregistrer(admin(), "email_public", "Contact@Exemple.test"), HttpStatus.OK);

        assertThat(publics("fr").corps()).contains("\"email_public\":{\"valeur\":\"contact@exemple.test\"}");
    }

    @Test
    void uneUrlSansSchemaEstCompleteeEtUnDomaineIncoherentDonneUnAvertissement() {
        var admin = admin();
        var valeurs = new LinkedHashMap<String, String>();
        valeurs.put("facebook", "facebook.com/club");
        valeurs.put("linkedin", "facebook.com/club"); // lien Facebook dans le champ LinkedIn

        var reponse = admin.put("/api/admin/parametres", lot(valeurs));

        assertStatut(reponse, HttpStatus.OK);
        assertThat(reponse.corps())
                .contains(
                        "\"avertissements\":[{\"champ\":\"linkedin\",\"message\":\"Ce lien ne semble pas être une page LinkedIn\"}]");
        assertThat(valeurEnBase("facebook")).isEqualTo("https://facebook.com/club");
        assertThat(valeurEnBase("linkedin"))
                .isEqualTo("https://facebook.com/club"); // enregistré malgré l'avertissement
    }

    @Test
    void uneAdresseWebDangereuseEstRefusee() {
        var reponse = enregistrer(admin(), "facebook", "javascript:alert(1)");

        assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(reponse.corps()).contains("\"champ\":\"facebook\"").contains("Adresse web invalide");
        assertThat(valeurEnBase("facebook")).isNull();
    }

    @Test
    void nomEtSiegeSontResolusDansLaLangueDemandee() {
        var valeurs = new LinkedHashMap<String, String>();
        valeurs.put("siege_fr", "Nouakchott");
        valeurs.put("nom_fr", "Club des Jeunes de Dafort");
        valeurs.put("nom_ar", "نادي شباب دافور");
        assertStatut(admin().put("/api/admin/parametres", lot(valeurs)), HttpStatus.OK);

        var fr = publics("fr").corps();
        assertThat(fr)
                .contains("\"siege\":{\"valeur\":\"Nouakchott\"}")
                .contains("\"nom\":{\"valeur\":\"Club des Jeunes de Dafort\"}")
                .doesNotContain("siege_fr", "siege_ar", "nom_fr", "nom_ar");
        var ar = publics("ar").corps();
        // Le nom arabe est renseigné ; le siège arabe est vide : repère, jamais la valeur française.
        assertThat(ar)
                .contains("\"nom\":{\"valeur\":\"نادي شباب دافور\"}")
                .contains("\"siege\":{\"repere\":\"[SIÈGE]\"}");
        assertThat(ar).doesNotContain("Nouakchott");
    }

    @Test
    void laDateDeCreationEstValideeEtLeFuturRefuse() {
        var admin = admin();
        assertStatut(enregistrer(admin, "date_creation", "2025-03-14"), HttpStatus.OK);
        assertThat(publics("fr").corps()).contains("\"date_creation\":{\"valeur\":\"2025-03-14\"}");

        var futur = enregistrer(admin, "date_creation", "2999-01-01");
        assertStatut(futur, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(futur.corps()).contains("Date invalide");
    }

    @Test
    void unReperePresentCommeValeurNEstPasAffichePubliquement() {
        // Un administrateur qui saisit lui-même « [À CONFIRMER] » ne doit pas voir ce texte passer pour une vraie
        // valeur.
        assertStatut(enregistrer(admin(), "recepisse", "[À CONFIRMER]"), HttpStatus.OK);

        assertThat(publics("fr").corps()).contains("\"recepisse\":{\"repere\":\"[N° DE RÉCÉPISSÉ]\"}");
    }

    @Test
    void aucunRepereQuandTousLesObligatoiresSontRenseignes() {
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
        var admin = admin();
        assertStatut(admin.put("/api/admin/parametres", lot(valeurs)), HttpStatus.OK);
        // Le logo est le seul champ restant (téléversement séparé) : tant qu'il manque, un seul repère subsiste.
        assertThat(publics("fr").corps()).containsOnlyOnce("[").contains("[LOGO]");
        assertThat(admin.get("/api/admin/parametres").corps()).contains("\"champsACompleter\":1");

        for (var langue : new String[] {"fr", "ar"}) {
            assertThat(publics(langue).corps()).doesNotContain("\"repere\":\"[DON", "[NUMÉRO", "[SIÈGE]", "[E-MAIL");
        }
    }

    @Test
    void laReponsePubliqueCompleteRestePetite() {
        var valeurs = new LinkedHashMap<String, String>();
        valeurs.put("don_bankily", "22334455");
        valeurs.put("don_masrvi", "33445566");
        valeurs.put("don_beneficiaire", "Bénéficiaire de test");
        valeurs.put("tel_principal", "44556677");
        valeurs.put("tel_secondaire", "22334455");
        valeurs.put("email_public", "public@exemple.test");
        valeurs.put("siege_fr", "Siège de test");
        valeurs.put("nom_fr", "Nom de test");
        valeurs.put("recepisse", "RECEPISSE-TEST");
        valeurs.put("date_creation", "2025-03-14");
        valeurs.put("facebook", "facebook.com/test");
        valeurs.put("linkedin", "linkedin.com/company/test");
        valeurs.put("youtube", "youtube.com/@test");
        assertStatut(admin().put("/api/admin/parametres", lot(valeurs)), HttpStatus.OK);

        // Constitution III (sobre en données) : moins de 2 Ko, même tout renseigné.
        assertThat(publics("fr").corps().getBytes(java.nio.charset.StandardCharsets.UTF_8).length)
                .isLessThan(2048);
    }
}
