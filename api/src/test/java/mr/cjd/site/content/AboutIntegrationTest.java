package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.media.MediaIntegrationTest;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Base des tests d'intégration de « Qui sommes-nous » (SPEC 008) : vrai PostgreSQL et raccourcis de saisie. */
public abstract class AboutIntegrationTest extends MediaIntegrationTest {

    protected static final JsonMapper JSON = JsonMapper.builder().build();

    protected static JsonNode json(TestHttpClient.Reply response) {
        return JSON.readTree(response.body());
    }

    protected static void expected(TestHttpClient.Reply response, HttpStatus status) {
        assertThat(response.status()).as(response.body()).isEqualTo(status.value());
    }

    protected static Map<String, String> pair(String fr, String ar) {
        var map = new LinkedHashMap<String, String>();
        map.put("fr", fr);
        map.put("ar", ar);
        return map;
    }

    /** Saisie complète prête à envoyer ; {@link #json()} produit le corps. */
    protected static final class Input {
        private int version;
        private Map<String, String> title = pair(null, null);
        private Map<String, String> presentation = pair(null, null);
        private Map<String, String> vision = pair(null, null);
        private Map<String, String> actionArea = pair(null, null);
        private final List<Map<String, Object>> missions = new ArrayList<>();

        public Input version(int version) {
            this.version = version;
            return this;
        }

        public Input title(String fr, String ar) {
            this.title = pair(fr, ar);
            return this;
        }

        public Input presentation(String fr, String ar) {
            this.presentation = pair(fr, ar);
            return this;
        }

        public Input vision(String fr, String ar) {
            this.vision = pair(fr, ar);
            return this;
        }

        public Input actionArea(String fr, String ar) {
            this.actionArea = pair(fr, ar);
            return this;
        }

        public Input mission(String fr, String ar) {
            missions.add(Map.of("label", pair(fr, ar)));
            return this;
        }

        public String json() {
            var body = new LinkedHashMap<String, Object>();
            body.put("version", version);
            body.put("title", title);
            body.put("presentation", presentation);
            body.put("vision", vision);
            body.put("actionArea", actionArea);
            body.put("missions", missions);
            return JSON.writeValueAsString(body);
        }
    }

    protected static Input input() {
        return new Input();
    }

    /** Saisie bilingue réaliste servant de point de départ. */
    protected static Input filledInput() {
        return input().title("Une association d'étudiants.", "جمعية طلابية.")
                .presentation("Une organisation communautaire.", "منظمة مجتمعية.")
                .vision("Une jeunesse instruite.", "شباب متعلم.")
                .actionArea("Dafort", "دافورت")
                .mission("Lutter contre l'échec scolaire", "مكافحة الرسوب")
                .mission("Promouvoir l'excellence", "تشجيع التميز");
    }

    protected int currentVersion(TestHttpClient admin) {
        var response = admin.get("/api/admin/about");
        expected(response, HttpStatus.OK);
        return json(response).get("version").asInt();
    }

    protected TestHttpClient.Reply save(TestHttpClient admin, Input input) {
        return admin.put(
                "/api/admin/about", input.version(currentVersion(admin)).json());
    }

    protected JsonNode publicAbout(String language) {
        var response = browser().get("/api/public/about?lang=" + language);
        expected(response, HttpStatus.OK);
        return json(response);
    }

    protected static List<String> texts(JsonNode array) {
        var list = new ArrayList<String>();
        array.forEach(n -> list.add(n.asText()));
        return list;
    }
}
