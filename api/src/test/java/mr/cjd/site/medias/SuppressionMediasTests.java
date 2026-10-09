package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.ClientHttp;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.medias.api.MediasApi;
import mr.cjd.site.medias.api.UsageMedia;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US5 : supprimer un média libre, jamais un média utilisé (FR-011, SC-006). */
class SuppressionMediasTests extends MediasIntegrationTest {

    @Autowired
    private MediasApi api;

    private ClientHttp.Reponse photo(ClientHttp navigateur) {
        return envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(1200, 800)), "ACTION");
    }

    @Test
    void unMediaUtiliseNePeutPasEtreSupprime() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var id = idDe(photo(navigateur));
        usages.declarer(id, new UsageMedia("ACTION", "42", "Distribution de fournitures"));
        usages.declarer(id, new UsageMedia("MEMBRE", "7", "Salou Camara"));
        var avant = fichiersStockes();

        var reponse = navigateur.appeler("DELETE", "/api/admin/medias/" + id, "");

        assertStatut(reponse, HttpStatus.CONFLICT);
        assertThat(reponse.corps())
                .contains("Cette photo est encore utilisée par : Distribution de fournitures, Salou Camara.")
                .contains("\"type\":\"ACTION\"")
                .contains("\"contenuId\":\"42\"")
                .contains("\"libelle\":\"Distribution de fournitures\"")
                .contains("\"type\":\"MEMBRE\"");
        assertThat(fichiersStockes()).isEqualTo(avant);
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(1);
        assertThat(actionsDuJournal()).doesNotContain("media.supprime");
    }

    @Test
    void supprimerUnMediaLibereEffaceFichiersEtLigne() {
        var editeur = sessionOuverte("EDITEUR");
        var cree = photo(editeur.navigateur());
        var id = idDe(cree);
        assertThat(fichiersStockes()).anyMatch(c -> c.startsWith("prive/") && c.endsWith("-apercu.jpg"));

        var reponse = editeur.navigateur().appeler("DELETE", "/api/admin/medias/" + id, "");

        assertStatut(reponse, HttpStatus.NO_CONTENT);
        assertThat(fichiersStockes())
                .as("original, aperçu complet et toutes les versions")
                .isEmpty();
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isZero();
        assertThat(actionsDuJournal()).contains("media.supprime");
        assertThat(jdbc.queryForObject(
                        "select utilisateur_id from journal where action = 'media.supprime'", UUID.class))
                .isEqualTo(editeur.id());
    }

    @Test
    void lAdressePubliqueNeRepondPlusApresSuppression() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var id = idDe(photo(navigateur));
        var publique = fichiersStockes().stream()
                .filter(c -> !c.startsWith("prive/"))
                .findFirst()
                .orElseThrow();
        assertThat(navigateur().getOctets("/media/" + publique).statut()).isEqualTo(200);

        navigateur.appeler("DELETE", "/api/admin/medias/" + id, "");

        assertThat(navigateur().getOctets("/media/" + publique).statut()).isNotEqualTo(200);
        assertThat(navigateur.get("/api/admin/medias/" + id).statut()).isEqualTo(404);
    }

    @Test
    void lApiPubliqueNeRenvoieJamaisUneImageSupprimee() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var id = idDe(photo(navigateur));
        assertThat(api.image(id, Langue.FR).src()).isNotEmpty();

        navigateur.appeler("DELETE", "/api/admin/medias/" + id, "");

        assertThatThrownBy(() -> api.image(id, Langue.FR)).isInstanceOf(IllegalArgumentException.class);
        assertThat(api.sansDescriptionFr(java.util.List.of(id))).isEmpty(); // inconnu : ignoré
    }

    @Test
    void supprimerUnLogoSvgNeSupprimeQueSonFichier() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var id = idDe(envoyer(navigateur, FabriqueImages.svgPropre(), "logo.svg", "image/svg+xml", "LOGO_PARTENAIRE"));
        assertThat(fichiersStockes()).hasSize(1);

        assertStatut(navigateur.appeler("DELETE", "/api/admin/medias/" + id, ""), HttpStatus.NO_CONTENT);

        assertThat(fichiersStockes()).isEmpty();
    }

    @Test
    void ilFautUneSessionEtLeMediaDoitExister() {
        var id = idDe(photo(sessionOuverte("EDITEUR").navigateur()));

        assertThat(navigateur().appeler("DELETE", "/api/admin/medias/" + id, "").statut())
                .isEqualTo(401);
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(1);
        var inconnu =
                sessionOuverte("EDITEUR").navigateur().appeler("DELETE", "/api/admin/medias/" + UUID.randomUUID(), "");
        assertStatut(inconnu, HttpStatus.NOT_FOUND);
    }

    @Test
    void unMediaRedevenuLibreEstSupprimable() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var id = idDe(photo(navigateur));
        usages.declarer(id, new UsageMedia("ACTION", "42", "Une action"));
        assertStatut(navigateur.appeler("DELETE", "/api/admin/medias/" + id, ""), HttpStatus.CONFLICT);

        usages.retirer(id);

        assertStatut(navigateur.appeler("DELETE", "/api/admin/medias/" + id, ""), HttpStatus.NO_CONTENT);
    }
}
