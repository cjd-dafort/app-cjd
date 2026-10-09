package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.auth.ClientHttp;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.medias.api.MediasApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US2 : descriptions FR / AR, règle de publication, repère de description absente (FR-009, principe V). */
class DescriptionMediasTests extends MediasIntegrationTest {

    @Autowired
    private MediasApi api;

    private ClientHttp.Reponse nouveauMedia(ClientHttp navigateur) {
        return envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(900, 600)), "ACTION");
    }

    private static String corps(int version, String champs) {
        return "{\"version\":" + version + (champs.isEmpty() ? "" : "," + champs) + "}";
    }

    @Test
    void sansDescriptionFrSignaleLesMediasSansDescription() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var vide = idDe(nouveauMedia(navigateur));
        var espaces = nouveauMedia(navigateur);
        var decrit = nouveauMedia(navigateur);
        var idEspaces = idDe(espaces);
        var idDecrit = idDe(decrit);
        assertStatut(
                navigateur.patch("/api/admin/medias/" + idEspaces, corps(versionDe(espaces), "\"altFr\":\"   \"")),
                HttpStatus.OK);
        assertStatut(
                navigateur.patch(
                        "/api/admin/medias/" + idDecrit, corps(versionDe(decrit), "\"altFr\":\"Les jeunes du club\"")),
                HttpStatus.OK);

        var signales = api.sansDescriptionFr(List.of(vide, idEspaces, idDecrit, UUID.randomUUID()));

        assertThat(signales).isEqualTo(Set.of(vide, idEspaces)); // vide et espaces seuls ; l'inconnu est ignoré
    }

    @Test
    void unePublicationNeDependQueDeLaDescriptionFrancaise() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = nouveauMedia(navigateur);
        var id = idDe(cree);

        // Description française seule : la règle de publication est satisfaite, l'arabe manque sans bloquer.
        var reponse =
                navigateur.patch("/api/admin/medias/" + id, corps(versionDe(cree), "\"altFr\":\"Les jeunes du club\""));

        assertStatut(reponse, HttpStatus.OK);
        assertThat(reponse.corps())
                .contains("\"altFr\":\"Les jeunes du club\"")
                .contains("\"descriptionFrManquante\":false")
                .contains("\"descriptionArManquante\":true");
        assertThat(api.sansDescriptionFr(List.of(id))).isEmpty();
    }

    @Test
    void imagePubliqueRendLaDescriptionDeLaLangue() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = nouveauMedia(navigateur);
        var id = idDe(cree);
        assertStatut(
                navigateur.patch(
                        "/api/admin/medias/" + id,
                        corps(versionDe(cree), "\"altFr\":\"Les jeunes du club\",\"altAr\":\"شباب النادي\"")),
                HttpStatus.OK);

        var fr = api.image(id, Langue.FR);
        var ar = api.image(id, Langue.AR);

        assertThat(fr.alt()).isEqualTo("Les jeunes du club");
        assertThat(fr.altAbsente()).isFalse();
        assertThat(ar.alt()).isEqualTo("شباب النادي");
        assertThat(ar.altAbsente()).isFalse();
    }

    @Test
    void imagePubliqueArabeSansDescriptionPorteLeRepere() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = nouveauMedia(navigateur);
        var id = idDe(cree);
        assertStatut(
                navigateur.patch("/api/admin/medias/" + id, corps(versionDe(cree), "\"altFr\":\"Les jeunes du club\"")),
                HttpStatus.OK);

        var ar = api.image(id, Langue.AR);

        // Rien n'est inventé : l'API signale l'absence, c'est le site qui affiche le repère.
        assertThat(ar.alt()).isEmpty();
        assertThat(ar.altAbsente()).isTrue();
        assertThat(api.image(id, Langue.FR).altAbsente()).isFalse();
    }

    @Test
    void uneDescriptionDePlusDeTroisCentsCaracteresEstRefusee() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = nouveauMedia(navigateur);
        var id = idDe(cree);

        var trop = navigateur.patch(
                "/api/admin/medias/" + id, corps(versionDe(cree), "\"altFr\":\"" + "a".repeat(301) + "\""));
        assertStatut(trop, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(trop.corps()).contains("\"champ\":\"altFr\"").contains("300 caractères");

        var limite = navigateur.patch(
                "/api/admin/medias/" + id, corps(versionDe(cree), "\"altFr\":\"" + "a".repeat(300) + "\""));
        assertStatut(limite, HttpStatus.OK);
    }

    @Test
    void deuxModificationsConcurrentesDonnentUn409() {
        var marie = sessionOuverte("EDITEUR");
        var omar = sessionOuverte("EDITEUR");
        var cree = nouveauMedia(marie.navigateur());
        var id = idDe(cree);
        int version = versionDe(cree);
        // Marie et Omar ont tous deux lu la version 0.
        assertStatut(
                marie.navigateur().patch("/api/admin/medias/" + id, corps(version, "\"altFr\":\"Version de Marie\"")),
                HttpStatus.OK);

        var perdant =
                omar.navigateur().patch("/api/admin/medias/" + id, corps(version, "\"altFr\":\"Version d'Omar\""));

        assertStatut(perdant, HttpStatus.CONFLICT);
        assertThat(perdant.corps())
                .contains("\"modifiePar\":\"Membre de test\"")
                .contains("\"modifieLe\"");
        assertThat(jdbc.queryForObject("select alt_fr from media", String.class))
                .isEqualTo("Version de Marie");
    }

    @Test
    void lesChampsAbsentsNeSontPasModifiesEtNullVideLeChamp() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = nouveauMedia(navigateur);
        var id = idDe(cree);
        var etape1 = navigateur.patch(
                "/api/admin/medias/" + id, corps(versionDe(cree), "\"altFr\":\"Français\",\"altAr\":\"عربي\""));
        var etape2 = navigateur.patch("/api/admin/medias/" + id, corps(versionDe(etape1), "\"altAr\":null"));

        assertStatut(etape2, HttpStatus.OK);
        assertThat(etape2.corps()).contains("\"altFr\":\"Français\"").contains("\"altAr\":null");
    }

    @Test
    void uneRequeteSansVersionOuAvecUnMauvaisTypeEstRefusee() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = nouveauMedia(navigateur);
        var id = idDe(cree);

        assertThat(navigateur
                        .patch("/api/admin/medias/" + id, "{\"altFr\":\"x\"}")
                        .statut())
                .isEqualTo(400);
        assertThat(navigateur
                        .patch("/api/admin/medias/" + id, corps(versionDe(cree), "\"altFr\":42"))
                        .statut())
                .isEqualTo(400);
        assertThat(navigateur
                        .patch("/api/admin/medias/" + UUID.randomUUID(), corps(0, "\"altFr\":\"x\""))
                        .statut())
                .isEqualTo(404);
    }

    @Test
    void patchSansSessionRepond401() {
        var cree = nouveauMedia(sessionOuverte("EDITEUR").navigateur());

        var reponse = navigateur().patch("/api/admin/medias/" + idDe(cree), corps(0, "\"altFr\":\"x\""));

        assertThat(reponse.statut()).isEqualTo(401);
    }

    @Test
    void lEditeurPeutDecrireEtLesDescriptionsSontInscritesAuJournal() {
        var editeur = sessionOuverte("EDITEUR");
        var cree = nouveauMedia(editeur.navigateur());
        var id = idDe(cree);

        var reponse = editeur.navigateur()
                .patch("/api/admin/medias/" + id, corps(versionDe(cree), "\"altFr\":\"Les jeunes du club\""));

        assertStatut(reponse, HttpStatus.OK);
        assertThat(actionsDuJournal()).contains("media.envoye", "media.decrit");
        assertThat(jdbc.queryForObject("select utilisateur_id from journal where action = 'media.decrit'", UUID.class))
                .isEqualTo(editeur.id());
        assertThat(libellesDuJournal("media.decrit").get(0)).doesNotContain("Les jeunes du club"); // pas le texte saisi
    }
}
