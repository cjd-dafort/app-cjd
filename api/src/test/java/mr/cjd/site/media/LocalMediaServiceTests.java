package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Mode développement : l'API sert les versions publiques, jamais le dossier privé. */
class LocalMediaServiceTests extends MediaIntegrationTest {

    @Test
    void publicVersionIsServedAndPrivateFolderNever() {
        var browser = openSession("EDITOR").browser();
        var response = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(900, 600)), "ACTION");
        var keys = storedFiles();
        var exposed =
                keys.stream().filter(c -> !c.startsWith("private/")).findFirst().orElseThrow();
        var privateItem =
                keys.stream().filter(c -> c.startsWith("private/")).findFirst().orElseThrow();

        var anonyme = browser();
        assertThat(anonyme.getBytes("/media/" + exposed).status()).isEqualTo(200);
        assertThat(anonyme.getBytes("/media/" + exposed).bytes()).isEqualTo(content(exposed));
        // Jamais servi : 404 (ou 401 quand la page d'erreur du conteneur est elle-même protégée).
        assertThat(anonyme.getBytes("/media/" + privateItem).status()).isIn(401, 404);
        assertThat(anonyme.getBytes("/media/private/").status()).isIn(401, 403, 404);
        assertThat(anonyme.getBytes("/media/../application.yml").status()).isIn(400, 401, 404);
        assertThat(response.status()).isEqualTo(201);
    }
}
