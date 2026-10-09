package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US5 : chaque champ modifié laisse une trace ; les champs sensibles sans leurs valeurs (FR-006, SC-004). */
class JournalParametresTests extends ParametresIntegrationTest {

    private List<Map<String, Object>> journal() {
        return jdbc.queryForList(
                "select utilisateur_id, action, type_contenu, contenu_id, libelle, cree_le from journal"
                        + " where type_contenu = 'parametre' order by id");
    }

    @Test
    void chaqueChampModifieProduitUneEntreeDeJournal() {
        var session = sessionOuverte("ADMIN");
        var valeurs = new LinkedHashMap<String, String>();
        valeurs.put("tel_secondaire", "33 44 55 66");
        valeurs.put("don_beneficiaire", "Club de test");

        assertStatut(session.navigateur().put("/api/admin/parametres", lot(valeurs)), HttpStatus.OK);

        var lignes = journal();
        assertThat(lignes).hasSize(2);
        assertThat(lignes).allSatisfy(l -> {
            assertThat(l.get("action")).isEqualTo("PARAMETRE_MODIFIE");
            assertThat(l.get("type_contenu")).isEqualTo("parametre");
            assertThat(l.get("utilisateur_id")).isEqualTo(session.id());
            assertThat(l.get("cree_le")).isNotNull();
        });
        assertThat(lignes.stream().map(l -> l.get("contenu_id")))
                .containsExactlyInAnyOrder("tel_secondaire", "don_beneficiaire");
        assertThat(lignes.stream().map(l -> (String) l.get("libelle")))
                .containsExactlyInAnyOrder(
                        "Second téléphone : (vide) → 33445566", "Nom du bénéficiaire : (vide) → Club de test");
    }

    @Test
    void lAncienneValeurEstConsigneeAuChangementSuivant() {
        var admin = admin();
        enregistrer(admin, "tel_secondaire", "33445566");
        enregistrer(admin, "tel_secondaire", "44556677");
        enregistrer(admin, "tel_secondaire", "");

        assertThat(journal().stream().map(l -> (String) l.get("libelle")))
                .containsExactly(
                        "Second téléphone : (vide) → 33445566",
                        "Second téléphone : 33445566 → 44556677",
                        "Second téléphone : 44556677 → (vide)");
    }

    @Test
    void unChampSensibleNeConsignePasSesValeurs() throws Exception {
        var admin = admin();
        var valeurs = new LinkedHashMap<String, String>();
        valeurs.put("email_public", "public-secret@exemple.test");
        valeurs.put("email_destinataire_messages", "messages-secret@exemple.test");
        assertStatut(admin.put("/api/admin/parametres", lot(valeurs)), HttpStatus.OK);
        var image = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(20, 20, BufferedImage.TYPE_INT_RGB), "png", image);
        assertStatut(
                admin.postFichier("/api/admin/parametres/logo", "fichier", "l.png", "image/png", image.toByteArray()),
                HttpStatus.OK);

        var libelles = journal().stream().map(l -> (String) l.get("libelle")).toList();

        assertThat(libelles)
                .containsExactlyInAnyOrder(
                        "Adresse e-mail publique modifié",
                        "Adresse de réception des messages du formulaire modifié",
                        "Logo modifié");
        assertThat(String.join(" ", libelles)).doesNotContain("secret", "@", "logo/", ".png");
    }

    @Test
    void aucunChangementAucuneEntree() {
        var admin = admin();
        enregistrer(admin, "tel_principal", "22334455");
        var avant = journal().size();

        enregistrer(admin, "tel_principal", "22334455"); // identique
        enregistrer(admin, "tel_principal", "22 33 44 55"); // identique après normalisation
        enregistrer(admin, "tel_secondaire", ""); // déjà vide

        assertThat(journal()).hasSize(avant);
    }

    @Test
    void unLotInvalideNEcritRienAuJournal() {
        var valeurs = new LinkedHashMap<String, String>();
        valeurs.put("tel_principal", "22334455");
        valeurs.put("don_bankily", "12");

        assertStatut(admin().put("/api/admin/parametres", lot(valeurs)), HttpStatus.UNPROCESSABLE_CONTENT);

        assertThat(journal()).isEmpty();
    }
}
