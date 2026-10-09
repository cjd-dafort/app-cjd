package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.auth.ClientHttp;
import mr.cjd.site.medias.infra.LimiteEnvois;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/**
 * Base des tests d'intégration des médias : vrai PostgreSQL, volume de médias temporaire vidé avant chaque test, et
 * des raccourcis pour envoyer un fichier, lire ce qui est stocké et relire le journal d'activité.
 */
public abstract class MediasIntegrationTest extends AuthIntegrationTest {

    @Autowired
    private LimiteEnvois limiteEnvois;

    /** Faux contenus qui « utilisent » un média (aucun module de contenu n'existe encore). */
    @Autowired
    protected FauxFournisseurUsage usages;

    @BeforeEach
    void remiseAZeroMedias() throws IOException {
        limiteEnvois.reinitialiser();
        usages.reinitialiser();
        try (var parcours = Files.walk(MEDIAS)) {
            parcours.sorted(Comparator.reverseOrder())
                    .filter(chemin -> !chemin.equals(MEDIAS))
                    .forEach(chemin -> {
                        try {
                            Files.delete(chemin);
                        } catch (IOException e) {
                            throw new UncheckedIOException(e);
                        }
                    });
        }
    }

    protected static ClientHttp.Reponse envoyer(
            ClientHttp navigateur, byte[] contenu, String nom, String type, String emplacement) {
        return navigateur.postFichier(
                "/api/admin/medias", Map.of("emplacement", emplacement), "fichier", nom, type, contenu);
    }

    protected static ClientHttp.Reponse envoyerPhoto(ClientHttp navigateur, byte[] jpeg, String emplacement) {
        return envoyer(navigateur, jpeg, "photo.jpg", "image/jpeg", emplacement);
    }

    protected static void assertStatut(ClientHttp.Reponse reponse, HttpStatus attendu) {
        assertThat(reponse.statut()).as(reponse.corps()).isEqualTo(attendu.value());
    }

    /** Identifiant du média dans une réponse JSON de création (« "id":"…" »). */
    protected static UUID idDe(ClientHttp.Reponse reponse) {
        var m = java.util.regex.Pattern.compile("\"id\"\\s*:\\s*\"([0-9a-f-]{36})\"")
                .matcher(reponse.corps());
        assertThat(m.find()).as(reponse.corps()).isTrue();
        return UUID.fromString(m.group(1));
    }

    /** Version (verrou optimiste) d'un média dans une réponse JSON. */
    protected static int versionDe(ClientHttp.Reponse reponse) {
        var m = java.util.regex.Pattern.compile("\"version\"\\s*:\\s*(\\d+)").matcher(reponse.corps());
        assertThat(m.find()).as(reponse.corps()).isTrue();
        return Integer.parseInt(m.group(1));
    }

    /** Clés (chemins relatifs) de tous les fichiers du volume des médias, triées. */
    protected static List<String> fichiersStockes() {
        try (var parcours = Files.walk(MEDIAS)) {
            return parcours.filter(Files::isRegularFile)
                    .map(chemin -> MEDIAS.relativize(chemin).toString().replace('\\', '/'))
                    .sorted()
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    protected static byte[] contenu(String cle) {
        try {
            return Files.readAllBytes(MEDIAS.resolve(cle));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    protected static Path chemin(String cle) {
        return MEDIAS.resolve(cle);
    }

    /** Actions inscrites au journal (dans l'ordre), par exemple {@code media.envoye}. */
    protected List<String> actionsDuJournal() {
        return jdbc.queryForList("select action from journal order by id", String.class);
    }

    protected List<String> libellesDuJournal(String action) {
        return jdbc.queryForList("select libelle from journal where action = ? order by id", String.class, action);
    }
}
