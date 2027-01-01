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
 * Base des tests d'intégration des actualités (SPEC 010) : vrai PostgreSQL, volume de médias temporaire, et raccourcis
 * pour saisir, créer, enregistrer, publier, programmer et lire les actualités.
 */
public abstract class NewsIntegrationTest extends MediaIntegrationTest {

    protected static final JsonMapper JSON = JsonMapper.builder().build();

    /** Couverture partagée par les saisies publiables d'un test : la photo est exigée pour publier (SPEC 010.2). */
    private UUID defaultCover;

    /** Saisie d'une actualité ; {@link #json()} produit le corps de la requête. */
    protected static final class NewsData {
        private Integer version;
        private UUID coverId;
        private boolean withPhoto;
        private String displayDate = "2026-08-24";
        private final Map<String, String[]> texts = new LinkedHashMap<>();

        public NewsData version(int version) {
            this.version = version;
            return this;
        }

        public NewsData cover(UUID coverId) {
            this.coverId = coverId;
            return this;
        }

        public NewsData displayDate(String displayDate) {
            this.displayDate = displayDate;
            return this;
        }

        public NewsData text(String field, String fr, String ar) {
            texts.put(field, new String[] {fr, ar});
            return this;
        }

        public NewsData title(String fr, String ar) {
            return text("title", fr, ar);
        }

        public String json() {
            var body = new LinkedHashMap<String, Object>();
            body.put("version", version);
            body.put("coverId", coverId == null ? null : coverId.toString());
            body.put("displayDate", displayDate);
            for (var field : new String[] {"title", "summary", "body"}) {
                var values = texts.getOrDefault(field, new String[] {null, null});
                var text = new LinkedHashMap<String, Object>();
                text.put("fr", values[0]);
                text.put("ar", values[1]);
                body.put(field, text);
            }
            return JSON.writeValueAsString(body);
        }
    }

    /** Titre seul : enregistrable, pas publiable. */
    protected static NewsData draftInput(String title) {
        return new NewsData().title(title, null);
    }

    /** Saisie complète FR et AR ; la photo est jointe à l'envoi : publiable telle quelle. */
    protected static NewsData publishable(String title) {
        var data = new NewsData();
        data.withPhoto = true;
        return data.title(title, "عنوان " + title)
                .text("summary", "Résumé de « " + title + " ».", "ملخص.")
                .text("body", "Texte **important**.", "نص.");
    }

    protected TestHttpClient.Reply create(TestHttpClient browser, NewsData input) {
        return browser.post("/api/admin/news", illustrated(browser, input).json());
    }

    protected UUID createId(TestHttpClient browser, NewsData input) {
        var response = create(browser, input);
        expected(response, HttpStatus.CREATED);
        return UUID.fromString(json(response).get("id").asText());
    }

    private NewsData illustrated(TestHttpClient browser, NewsData input) {
        if (input.withPhoto && input.coverId == null) {
            if (defaultCover == null) {
                defaultCover = newsCover(browser);
            }
            input.coverId = defaultCover;
        }
        return input;
    }

    protected TestHttpClient.Reply readAdmin(TestHttpClient browser, UUID id) {
        return browser.get("/api/admin/news/" + id);
    }

    protected TestHttpClient.Reply save(TestHttpClient browser, UUID id, NewsData input) {
        return browser.put("/api/admin/news/" + id, illustrated(browser, input).json());
    }

    protected TestHttpClient.Reply action(TestHttpClient browser, UUID id, String action, int version) {
        return browser.post("/api/admin/news/" + id + "/" + action, "{\"version\":" + version + "}");
    }

    protected TestHttpClient.Reply publish(TestHttpClient browser, UUID id) {
        return action(browser, id, "publish", currentVersion(browser, id));
    }

    protected TestHttpClient.Reply schedule(TestHttpClient browser, UUID id, String at) {
        return browser.post(
                "/api/admin/news/" + id + "/schedule",
                "{\"version\":" + currentVersion(browser, id) + ",\"scheduledFor\":\"" + at + "\"}");
    }

    protected int currentVersion(TestHttpClient browser, UUID id) {
        var response = readAdmin(browser, id);
        expected(response, HttpStatus.OK);
        return json(response).get("version").asInt();
    }

    protected String status(TestHttpClient browser, UUID id) {
        return json(readAdmin(browser, id)).get("status").asText();
    }

    protected UUID createAndPublish(TestHttpClient browser, NewsData input) {
        var id = createId(browser, input);
        expected(publish(browser, id), HttpStatus.OK);
        return id;
    }

    protected String slugOf(TestHttpClient browser, UUID id) {
        return json(readAdmin(browser, id)).get("slug").asText();
    }

    protected TestHttpClient.Reply publicList(String language) {
        return browser().get("/api/public/news?lang=" + language);
    }

    protected TestHttpClient.Reply publicPage(String slug, String language) {
        return browser().get("/api/public/news/" + slug + "?lang=" + language);
    }

    /** Titres affichés par le site, dans l'ordre. */
    protected List<String> publicTitles(String language) {
        var titles = new ArrayList<String>();
        json(publicList(language)).forEach(card -> titles.add(card.get("title").asText()));
        return titles;
    }

    /** Couverture d'actualité 3:2, décrite en français. */
    protected UUID newsCover(TestHttpClient browser) {
        var response = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1800, 1200)), "NEWS");
        expected(response, HttpStatus.CREATED);
        return idDe(response);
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
