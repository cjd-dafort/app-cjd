package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.media.ImageFactory;
import mr.cjd.site.media.MediaIntegrationTest;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Base des tests d'intégration des actions (SPEC 006) : vrai PostgreSQL, volume de médias temporaire, et raccourcis pour
 * saisir, créer, enregistrer, publier et lire les actions. Les tests qui publient partent de {@link #publishable}.
 */
public abstract class ActionIntegrationTest extends MediaIntegrationTest {

    protected static final JsonMapper JSON = JsonMapper.builder().build();

    /** Saisie d'une action, construite champ par champ ; {@link #json()} produit le corps de la requête. */
    protected static final class InputData {
        private Integer version;
        private UUID photoId;
        private String date = "2026-07-04";
        private Integer schoolYear = 2025;
        private final Map<String, String[]> texts = new LinkedHashMap<>();
        private boolean featured;
        private final List<Map<String, Object>> results = new ArrayList<>();

        public InputData version(int version) {
            this.version = version;
            return this;
        }

        public InputData photo(UUID photoId) {
            this.photoId = photoId;
            return this;
        }

        public InputData date(String date) {
            this.date = date;
            return this;
        }

        public InputData schoolYear(Integer schoolYear) {
            this.schoolYear = schoolYear;
            return this;
        }

        public InputData text(String field, String fr, String ar) {
            texts.put(field, new String[] {fr, ar});
            return this;
        }

        public InputData title(String fr, String ar) {
            return text("title", fr, ar);
        }

        public InputData featured(boolean featured) {
            this.featured = featured;
            return this;
        }

        public InputData result(String value, String fr, String ar) {
            var result = new LinkedHashMap<String, Object>();
            result.put("value", value);
            result.put("label", bilingual(fr, ar));
            results.add(result);
            return this;
        }

        public String json() {
            var body = new LinkedHashMap<String, Object>();
            body.put("version", version);
            body.put("photoId", photoId == null ? null : photoId.toString());
            body.put("date", date);
            body.put("schoolYear", schoolYear);
            for (var field : new String[] {"place", "title", "description", "shortNote"}) {
                var values = texts.getOrDefault(field, new String[] {null, null});
                body.put(field, bilingual(values[0], values[1]));
            }
            body.put("featured", featured);
            body.put("results", results);
            return JSON.writeValueAsString(body);
        }

        private static Map<String, Object> bilingual(String fr, String ar) {
            var text = new LinkedHashMap<String, Object>();
            text.put("fr", fr);
            text.put("ar", ar);
            return text;
        }
    }

    /** Titre seul : enregistrable, pas publiable. */
    protected static InputData draftInput(String title) {
        return new InputData().title(title, null);
    }

    /** Saisie complète FR et AR, avec une photo d'action décrite en français : publiable telle quelle. */
    protected InputData publishable(String title) {
        var author = openSession("ADMIN").browser();
        var photo = actionPhoto(author);
        expected(describe(author, photo, "Des élèves en classe", "تلاميذ في القسم"), HttpStatus.OK);
        return new InputData()
                .photo(photo)
                .title(title, "عنوان " + title)
                .text("place", "Dafort", "دافورت")
                .text("description", "Une description.", "وصف.")
                .text("shortNote", "Co-organisée", "بالشراكة");
    }

    protected TestHttpClient.Reply create(TestHttpClient browser, InputData input) {
        return browser.post("/api/admin/actions", input.json());
    }

    /** Crée l'action et renvoie son identifiant. */
    protected UUID createId(TestHttpClient browser, InputData input) {
        var response = create(browser, input);
        expected(response, HttpStatus.CREATED);
        return UUID.fromString(json(response).get("id").asText());
    }

    protected TestHttpClient.Reply readAdmin(TestHttpClient browser, UUID id) {
        return browser.get("/api/admin/actions/" + id);
    }

    protected TestHttpClient.Reply list(TestHttpClient browser) {
        return browser.get("/api/admin/actions");
    }

    protected TestHttpClient.Reply save(TestHttpClient browser, UUID id, InputData input) {
        return browser.put("/api/admin/actions/" + id, input.json());
    }

    protected TestHttpClient.Reply publish(TestHttpClient browser, UUID id, int version) {
        return browser.post("/api/admin/actions/" + id + "/publish", "{\"version\":" + version + "}");
    }

    protected TestHttpClient.Reply feature(TestHttpClient browser, UUID id, int version, boolean featured) {
        return browser.put(
                "/api/admin/actions/" + id + "/featured",
                "{\"version\":" + version + ",\"featured\":" + featured + "}");
    }

    protected TestHttpClient.Reply unpublish(TestHttpClient browser, UUID id, int version) {
        return browser.post("/api/admin/actions/" + id + "/unpublish", "{\"version\":" + version + "}");
    }

    /** Historique des versions (SPEC 006.2), de la plus récente à la plus ancienne. */
    protected TestHttpClient.Reply revisions(TestHttpClient browser, UUID id) {
        return browser.get("/api/admin/actions/" + id + "/revisions");
    }

    protected TestHttpClient.Reply revisions(TestHttpClient browser, UUID id, UUID before) {
        return browser.get("/api/admin/actions/" + id + "/revisions?before=" + before);
    }

    protected TestHttpClient.Reply restore(TestHttpClient browser, UUID id, UUID revisionId, int version) {
        return browser.post(
                "/api/admin/actions/" + id + "/revisions/" + revisionId + "/restore", "{\"version\":" + version + "}");
    }

    /** Éléments de la première page de l'historique. */
    protected List<JsonNode> revisionItems(TestHttpClient browser, UUID id) {
        var response = revisions(browser, id);
        expected(response, HttpStatus.OK);
        var items = new ArrayList<JsonNode>();
        json(response).get("items").forEach(items::add);
        return items;
    }

    protected static List<String> kinds(List<JsonNode> items) {
        return items.stream().map(i -> i.get("kind").asText()).toList();
    }

    protected TestHttpClient.Reply readPublic(String language) {
        return browser().get("/api/public/actions?lang=" + language);
    }

    protected TestHttpClient.Reply readPublic(String language, String token) {
        return browser().get("/api/public/actions?lang=" + language + "&preview=" + token);
    }

    /** Version actuelle de l'action, lue comme le ferait l'écran. */
    protected int currentVersion(TestHttpClient browser, UUID id) {
        var response = readAdmin(browser, id);
        expected(response, HttpStatus.OK);
        return json(response).get("version").asInt();
    }

    /** Crée puis publie l'action ; renvoie son identifiant. */
    protected UUID createAndPublish(TestHttpClient browser, InputData input) {
        var id = createId(browser, input);
        expected(publish(browser, id, currentVersion(browser, id)), HttpStatus.OK);
        return id;
    }

    /** Titres publiés d'une année, dans l'ordre du site. */
    protected List<String> publicTitles(String language, int schoolYear) {
        var titles = new ArrayList<String>();
        for (var year : json(readPublic(language)).get("years")) {
            if (year.get("schoolYear").asInt() == schoolYear) {
                year.get("actions").forEach(a -> titles.add(a.get("title").asText()));
            }
        }
        return titles;
    }

    protected UUID actionPhoto(TestHttpClient browser) {
        var response = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1200, 800)), "ACTION");
        expected(response, HttpStatus.CREATED);
        return idDe(response);
    }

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

    protected static JsonNode json(TestHttpClient.Reply response) {
        return JSON.readTree(response.body());
    }

    protected static void expected(TestHttpClient.Reply response, HttpStatus status) {
        assertThat(response.status()).as(response.body()).isEqualTo(status.value());
    }

    protected static Map<String, String> fieldErrors(TestHttpClient.Reply response) {
        var errors = new LinkedHashMap<String, String>();
        json(response)
                .get("errors")
                .forEach(e ->
                        errors.put(e.get("field").asText(), e.get("message").asText()));
        return errors;
    }
}
