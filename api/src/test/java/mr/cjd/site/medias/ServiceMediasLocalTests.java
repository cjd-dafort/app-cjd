package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Mode développement : l'API sert les versions publiques, jamais le dossier privé. */
class ServiceMediasLocalTests extends MediasIntegrationTest {

    @Test
    void uneVersionPubliqueEstServieEtLeDossierPriveJamais() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var reponse = envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(900, 600)), "ACTION");
        var cles = fichiersStockes();
        var publique =
                cles.stream().filter(c -> !c.startsWith("prive/")).findFirst().orElseThrow();
        var privee =
                cles.stream().filter(c -> c.startsWith("prive/")).findFirst().orElseThrow();

        var anonyme = navigateur();
        assertThat(anonyme.getOctets("/media/" + publique).statut()).isEqualTo(200);
        assertThat(anonyme.getOctets("/media/" + publique).octets()).isEqualTo(contenu(publique));
        // Jamais servi : 404 (ou 401 quand la page d'erreur du conteneur est elle-même protégée).
        assertThat(anonyme.getOctets("/media/" + privee).statut()).isIn(401, 404);
        assertThat(anonyme.getOctets("/media/prive/").statut()).isIn(401, 403, 404);
        assertThat(anonyme.getOctets("/media/../application.yml").statut()).isIn(400, 401, 404);
        assertThat(reponse.statut()).isEqualTo(201);
    }
}
