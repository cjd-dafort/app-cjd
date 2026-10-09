package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.media.ImageFactory;
import mr.cjd.site.media.MediaIntegrationTest;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Base des tests d'intégration de l'accroche : vrai PostgreSQL, volume de médias temporaire (hérités de la SPEC 003) et
 * des raccourcis pour saisir, enregistrer, publier et lire l'accroche. Les tests qui publient partent de
 * {@link #publishableInput()} : elle gagne une photo avec ses descriptions quand la photo devient obligatoire (US3).
 */
public abstract class HeroIntegrationTest extends MediaIntegrationTest {

    protected static final JsonMapper JSON = JsonMapper.builder().build();

    /** Saisie de l'accroche, construite champ par champ ; {@link #json()} produit le corps de la requête. */
    protected static final class InputData {
        private int version;
        private final Map<String, String[]> texts = new LinkedHashMap<>();
        private UUID photoId;

        public InputData version(int version) {
            this.version = version;
            return this;
        }

        public InputData text(String field, String fr, String ar) {
            texts.put(field, new String[] {fr, ar});
            return this;
        }

        public InputData title(String fr, String ar) {
            return text("title", fr, ar);
        }

        public InputData highlightedWord(String fr, String ar) {
            return text("highlightedWord", fr, ar);
        }

        public InputData intro(String fr, String ar) {
            return text("intro", fr, ar);
        }

        public InputData button1(String fr, String ar) {
            return text("button1", fr, ar);
        }

        public InputData button2(String fr, String ar) {
            return text("button2", fr, ar);
        }

        public InputData photo(UUID photoId) {
            this.photoId = photoId;
            return this;
        }

        public String json() {
            var body = new LinkedHashMap<String, Object>();
            body.put("version", version);
            for (var field : new String[] {"title", "highlightedWord", "intro", "button1", "button2"}) {
                var values = texts.getOrDefault(field, new String[] {null, null});
                var bilingual = new LinkedHashMap<String, Object>();
                bilingual.put("fr", values[0]);
                bilingual.put("ar", values[1]);
                body.put(field, bilingual);
            }
            body.put("photoId", photoId == null ? null : photoId.toString());
            return JSON.writeValueAsString(body);
        }
    }

    /** Saisie française complète, arabe renseigné, sans photo (la photo est ajoutée par {@code publishableInput}). */
    protected InputData frenchInput() {
        return new InputData()
                .title("Aidons chaque élève de Dafort à réussir ses examens.", "لنساعد كل تلميذ في دافورت على النجاح")
                .highlightedWord("réussir", "النجاح")
                .intro("Depuis mai 2025, des étudiants bénévoles donnent des cours de soutien.", "منذ مايو 2025")
                .button1("Faire un don", "تبرّع الآن")
                .button2("Devenir bénévole", "انضم متطوعًا");
    }

    /**
     * Saisie qui satisfait toutes les règles de publication : textes français complets et photo de l'accroche avec ses
     * descriptions française et arabe (FR-017). Chaque appel téléverse une photo neuve.
     */
    protected InputData publishableInput() {
        var author = openSession("ADMIN").browser();
        var photo = heroPhoto(author);
        expected(
                describe(author, photo, "Les membres du club avec des élèves", "أعضاء النادي مع التلاميذ"),
                HttpStatus.OK);
        return frenchInput().photo(photo);
    }

    protected TestHttpClient.Reply readAdmin(TestHttpClient browser) {
        return browser.get("/api/admin/hero");
    }

    protected TestHttpClient.Reply save(TestHttpClient browser, InputData input) {
        return browser.put("/api/admin/hero", input.json());
    }

    protected TestHttpClient.Reply publish(TestHttpClient browser, int version) {
        return browser.post("/api/admin/hero/publish", "{\"version\":" + version + "}");
    }

    protected TestHttpClient.Reply readPublic(String language) {
        return browser().get("/api/public/hero?lang=" + language);
    }

    protected TestHttpClient.Reply readPublic(String language, String token) {
        return browser().get("/api/public/hero?lang=" + language + "&preview=" + token);
    }

    protected static JsonNode json(TestHttpClient.Reply response) {
        return JSON.readTree(response.body());
    }

    protected static void expected(TestHttpClient.Reply response, HttpStatus status) {
        assertThat(response.status()).as(response.body()).isEqualTo(status.value());
    }

    /** Numéro de version actuel de l'accroche, lu comme le ferait l'écran d'administration. */
    protected int currentVersion(TestHttpClient browser) {
        var response = readAdmin(browser);
        expected(response, HttpStatus.OK);
        return json(response).get("version").asInt();
    }

    /** Enregistre la saisie avec la version actuelle et renvoie la version suivante. */
    protected int saveAndReadVersion(TestHttpClient browser, InputData input) {
        var response = save(browser, input.version(currentVersion(browser)));
        expected(response, HttpStatus.OK);
        return json(response).get("version").asInt();
    }

    /** Envoie une photo à l'emplacement {@code HERO} et renvoie son identifiant. */
    protected UUID heroPhoto(TestHttpClient browser) {
        var response = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1200, 800)), "HERO");
        expected(response, HttpStatus.CREATED);
        return idDe(response);
    }

    /** Fixe les descriptions d'un média ({@code null} : non modifiée) et renvoie la réponse. */
    protected TestHttpClient.Reply describe(TestHttpClient browser, UUID mediaId, String altFr, String altAr) {
        var read = browser.get("/api/admin/media/" + mediaId);
        expected(read, HttpStatus.OK);
        var body = new LinkedHashMap<String, Object>();
        body.put("version", versionDe(read));
        if (altFr != null) {
            body.put("altFr", altFr);
        }
        if (altAr != null) {
            body.put("altAr", altAr);
        }
        return browser.patch("/api/admin/media/" + mediaId, JSON.writeValueAsString(body));
    }
}
