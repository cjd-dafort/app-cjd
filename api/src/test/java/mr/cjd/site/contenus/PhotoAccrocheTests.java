package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import mr.cjd.site.auth.ClientHttp;
import mr.cjd.site.medias.FabriqueImages;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** US3 : la photo de l'accroche (3:2, descriptions FR et AR) ; l'ancienne reste en ligne tant que la nouvelle n'est pas publiée. */
class PhotoAccrocheTests extends AccrocheIntegrationTest {

    @Autowired
    private CacheManager caches;

    private static String messagePhoto(JsonNode probleme) {
        for (var erreur : probleme.get("erreurs")) {
            if (erreur.get("champ").asText().equals("photoId")) {
                return erreur.get("message").asText();
            }
        }
        return null;
    }

    private UUID photoDecrite(ClientHttp admin, String altFr, String altAr) {
        var photo = photoAccroche(admin);
        attendu(decrire(admin, photo, altFr, altAr), HttpStatus.OK);
        return photo;
    }

    private void viderLeCachePublic() {
        caches.getCache("accroche-public").clear();
    }

    @Test
    void emplacementImpose() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var uneAction =
                idDe(envoyerPhoto(admin, FabriqueImages.jpeg(FabriqueImages.photoRealiste(1200, 800)), "ACTION"));

        var autreEmplacement = enregistrer(admin, saisieFrancaise().version(0).photo(uneAction));
        var inconnue = enregistrer(admin, saisieFrancaise().version(0).photo(UUID.randomUUID()));

        attendu(autreEmplacement, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(autreEmplacement))).isEqualTo("Cette photo n'est pas prévue pour l'accroche");
        attendu(inconnue, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(inconnue))).isEqualTo("Photo inconnue");
        assertThat(jdbc.queryForObject("select brouillon is null from accroche", Boolean.class))
                .isTrue();
    }

    @Test
    void unePhotoDeLAccrocheEstEnregistrable() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoAccroche(admin); // sans description : enregistrable, pas publiable

        var reponse = enregistrer(admin, saisieFrancaise().version(0).photo(photo));

        attendu(reponse, HttpStatus.OK);
        assertThat(json(reponse).get("travail").get("photoId").asText()).isEqualTo(photo.toString());
        assertThat(json(reponse).get("photoPublieeId").isNull()).isTrue();
    }

    @Test
    void photoObligatoireAPublier() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(admin, saisieFrancaise());

        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(reponse))).isEqualTo("Choisissez une photo pour publier");
        assertThat(json(lirePublic("fr")).get("titre").isNull()).isTrue();
    }

    @Test
    void descriptionFrManquante() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoDecrite(admin, null, "وصف");
        var version =
                enregistrerEtLireVersion(admin, saisieFrancaise().photo(photo)); // l'enregistrement reste possible

        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(reponse))).isEqualTo("Description française manquante");
    }

    @Test
    void descriptionArManquante() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoDecrite(admin, "Les jeunes du club", null);
        var version = enregistrerEtLireVersion(admin, saisieFrancaise().photo(photo));

        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(reponse))).isEqualTo("Description arabe manquante");
        assertThat(json(lirePublic("fr")).get("photo").isNull()).isTrue();
    }

    @Test
    void uneDescriptionDeSeulsEspacesCompteCommeManquante() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoDecrite(admin, "   ", "وصف");
        var version = enregistrerEtLireVersion(admin, saisieFrancaise().photo(photo));

        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(messagePhoto(json(reponse))).isEqualTo("Description française manquante");
    }

    @Test
    void photoPubliee() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoDecrite(admin, "Les jeunes du club", "شباب النادي");
        var version = enregistrerEtLireVersion(admin, saisieFrancaise().photo(photo));

        var reponse = publier(admin, version);

        attendu(reponse, HttpStatus.OK);
        var fr = json(lirePublic("fr")).get("photo");
        var ar = json(lirePublic("ar")).get("photo");
        assertThat(fr.get("alt").asText()).isEqualTo("Les jeunes du club");
        assertThat(fr.get("altAbsente").asBoolean()).isFalse();
        assertThat(ar.get("alt").asText()).isEqualTo("شباب النادي"); // la description arabe, jamais la française
        assertThat(fr.get("src").asText()).contains(photo.toString()).doesNotContain("prive");
        assertThat(fr.get("srcsetWebp").asText()).contains("480w");
        assertThat(fr.get("largeur").asInt()).isPositive();
        assertThat(json(reponse).get("accroche").get("photoPublieeId").asText()).isEqualTo(photo.toString());
    }

    @Test
    void anciennePhotoTantQueNonPublie() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var ancienne = photoDecrite(admin, "Ancienne photo", "صورة قديمة");
        var version = enregistrerEtLireVersion(admin, saisieFrancaise().photo(ancienne));
        attendu(publier(admin, version), HttpStatus.OK);
        var nouvelle = photoDecrite(admin, "Nouvelle photo", "صورة جديدة");

        enregistrerEtLireVersion(admin, saisieFrancaise().photo(nouvelle)); // enregistrée, pas publiée

        var publique = json(lirePublic("fr")).get("photo");
        assertThat(publique.get("src").asText()).contains(ancienne.toString()).doesNotContain(nouvelle.toString());
        var admin2 = json(lireAdmin(admin));
        assertThat(admin2.get("travail").get("photoId").asText()).isEqualTo(nouvelle.toString());
        assertThat(admin2.get("photoPublieeId").asText()).isEqualTo(ancienne.toString());
        assertThat(admin2.get("statut").asText()).isEqualTo("PUBLIE_MODIFIE");
    }

    @Test
    void laNouvellePhotoApparaitApresPublication() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var ancienne = photoDecrite(admin, "Ancienne photo", "صورة قديمة");
        attendu(publier(admin, enregistrerEtLireVersion(admin, saisieFrancaise().photo(ancienne))), HttpStatus.OK);
        var nouvelle = photoDecrite(admin, "Nouvelle photo", "صورة جديدة");
        var version = enregistrerEtLireVersion(admin, saisieFrancaise().photo(nouvelle));

        attendu(publier(admin, version), HttpStatus.OK);

        assertThat(json(lirePublic("fr")).get("photo").get("src").asText()).contains(nouvelle.toString());
    }

    @Test
    void rienDePublie() {
        assertThat(json(lirePublic("fr")).get("photo").isNull()).isTrue();
    }

    @Test
    void photoDuBrouillonSupprimeeDuStockage() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoDecrite(admin, "Photo", "صورة");
        enregistrerEtLireVersion(admin, saisieFrancaise().photo(photo));
        var jeton = jetonApercu(admin);
        jdbc.update(
                "delete from media where id = ?", photo); // le brouillon n'a pas de clé étrangère : le média disparaît

        var reponse = lirePublic("fr", jeton);

        attendu(reponse, HttpStatus.OK); // jamais d'exception ni d'image cassée : pas de photo
        assertThat(json(reponse).get("photo").isNull()).isTrue();
        assertThat(json(reponse).get("apercu").asBoolean()).isTrue();
    }

    @Test
    void lAperçuMontreLaPhotoDuBrouillon() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoDecrite(admin, "Photo", "صورة");
        enregistrerEtLireVersion(admin, saisieFrancaise().photo(photo));

        var reponse = lirePublic("fr", jetonApercu(admin));

        assertThat(json(reponse).get("photo").get("src").asText()).contains(photo.toString());
        assertThat(json(lirePublic("fr")).get("photo").isNull()).isTrue();
    }

    @Test
    void descriptionDeLaPhotoEnLigne() {
        // FR-018 : description et recadrage appartiennent au média ; modifiés sur la photo en ligne, ils s'appliquent
        // au site sans nouvelle publication (dérogation assumée au principe VI, R-15).
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoDecrite(admin, "Description d'origine", "الوصف الأصلي");
        attendu(publier(admin, enregistrerEtLireVersion(admin, saisieFrancaise().photo(photo))), HttpStatus.OK);
        assertThat(json(lirePublic("ar")).get("photo").get("alt").asText()).isEqualTo("الوصف الأصلي");

        attendu(decrire(admin, photo, null, "الوصف المصحَّح"), HttpStatus.OK);
        viderLeCachePublic(); // au plus 30 s d'attente sinon (expiration du cache)

        assertThat(json(lirePublic("ar")).get("photo").get("alt").asText()).isEqualTo("الوصف المصحَّح");
        assertThat(json(lirePublic("fr")).get("photo").get("alt").asText()).isEqualTo("Description d'origine");
    }

    @Test
    void descriptionDUnePhotoNonPublieeNeChangeRienEnLigne() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var enLigne = photoDecrite(admin, "En ligne", "على الخط");
        attendu(publier(admin, enregistrerEtLireVersion(admin, saisieFrancaise().photo(enLigne))), HttpStatus.OK);
        var enPreparation = photoDecrite(admin, "En préparation", "قيد التحضير");
        enregistrerEtLireVersion(admin, saisieFrancaise().photo(enPreparation));

        attendu(decrire(admin, enPreparation, "Description modifiée", "وصف معدل"), HttpStatus.OK);
        viderLeCachePublic();

        var publique = json(lirePublic("fr")).get("photo");
        assertThat(publique.get("alt").asText()).isEqualTo("En ligne");
        assertThat(publique.get("src").asText()).contains(enLigne.toString());
    }

    @Test
    void photoPublieeId() {
        var admin = sessionOuverte("ADMIN").navigateur();
        assertThat(json(lireAdmin(admin)).get("photoPublieeId").isNull()).isTrue();
        var photo = photoDecrite(admin, "Photo", "صورة");
        attendu(publier(admin, enregistrerEtLireVersion(admin, saisieFrancaise().photo(photo))), HttpStatus.OK);
        assertThat(json(lireAdmin(admin)).get("photoPublieeId").asText()).isEqualTo(photo.toString());

        var autre = photoDecrite(admin, "Autre", "أخرى");
        enregistrerEtLireVersion(admin, saisieFrancaise().photo(autre));

        var apres = json(lireAdmin(admin));
        assertThat(apres.get("photoPublieeId").asText())
                .isEqualTo(photo.toString()); // inchangé : seule la publication le change
        assertThat(apres.get("travail").get("photoId").asText()).isEqualTo(autre.toString());
    }

    private String jetonApercu(ClientHttp admin) {
        var url =
                json(admin.get("/api/admin/accroche/apercu?lang=fr")).get("url").asText();
        return url.substring(url.indexOf("apercu=") + "apercu=".length());
    }
}
