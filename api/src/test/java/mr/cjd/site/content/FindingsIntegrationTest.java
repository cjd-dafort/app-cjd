package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.auth.TestHttpClient;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Base des tests d'intégration du constat : vrai PostgreSQL (hérité de la SPEC 001) et raccourcis pour saisir,
 * enregistrer, publier et lire le constat. Les tests qui publient partent de {@link #publishableInput()}.
 */
public abstract class FindingsIntegrationTest extends AuthIntegrationTest {

    protected static final JsonMapper JSON = JsonMapper.builder().build();

    /** Saisie du constat, construite élément par élément ; {@link #json()} produit le corps de la requête. */
    protected static final class InputData {
        private int version;
        private String[] title = {null, null};
        private String[] explanation = {null, null};
        private final List<Map<String, Object>> keyFigures = new ArrayList<>();
        private final List<Map<String, Object>> examResults = new ArrayList<>();

        public InputData version(int version) {
            this.version = version;
            return this;
        }

        public InputData title(String fr, String ar) {
            this.title = new String[] {fr, ar};
            return this;
        }

        public InputData explanation(String fr, String ar) {
            this.explanation = new String[] {fr, ar};
            return this;
        }

        public InputData keyFigure(String value, String fr, String ar) {
            var figure = new LinkedHashMap<String, Object>();
            figure.put("value", value);
            figure.put("label", bilingual(fr, ar));
            keyFigures.add(figure);
            return this;
        }

        public InputData examResult(Integer admitted, Integer total, String fr, String ar, boolean toConfirm) {
            var result = new LinkedHashMap<String, Object>();
            result.put("admitted", admitted);
            result.put("total", total);
            result.put("label", bilingual(fr, ar));
            result.put("toConfirm", toConfirm);
            examResults.add(result);
            return this;
        }

        public InputData examResult(Integer admitted, Integer total, String fr, String ar) {
            return examResult(admitted, total, fr, ar, false);
        }

        public InputData clearExamResults() {
            examResults.clear();
            return this;
        }

        public String json() {
            var body = new LinkedHashMap<String, Object>();
            body.put("version", version);
            body.put("title", bilingual(title[0], title[1]));
            body.put("explanation", bilingual(explanation[0], explanation[1]));
            body.put("keyFigures", keyFigures);
            body.put("examResults", examResults);
            return JSON.writeValueAsString(body);
        }

        private static Map<String, Object> bilingual(String fr, String ar) {
            var text = new LinkedHashMap<String, Object>();
            text.put("fr", fr);
            text.put("ar", ar);
            return text;
        }
    }

    /** Saisie complète en français et en arabe : publiable telle quelle. */
    protected InputData publishableInput() {
        return new InputData()
                .title("En 2024-2025, aucun élève de Dafort n'a obtenu le brevet.", "في 2024-2025، لم ينجح أي تلميذ")
                .explanation("Nous avons répondu par des cours de soutien.", "وكان ردّنا دروس دعم")
                .keyFigure("0 %", "de réussite au brevet", "نسبة النجاح في شهادة الإعدادية")
                .keyFigure("14 %", "au concours d'entrée au collège", "في مسابقة دخول السنة الأولى إعدادي")
                .examResult(11, 34, "candidats au bac admis en 2026", "مترشحًا للباكالوريا نجحوا في 2026")
                .examResult(11, 23, "candidats au bac admis en 2025", "مترشحًا للباكالوريا نجحوا في 2025");
    }

    protected TestHttpClient.Reply readAdmin(TestHttpClient browser) {
        return browser.get("/api/admin/findings");
    }

    protected TestHttpClient.Reply save(TestHttpClient browser, InputData input) {
        return browser.put("/api/admin/findings", input.json());
    }

    protected TestHttpClient.Reply publish(TestHttpClient browser, int version) {
        return browser.post("/api/admin/findings/publish", "{\"version\":" + version + "}");
    }

    protected TestHttpClient.Reply readPublic(String language) {
        return browser().get("/api/public/findings?lang=" + language);
    }

    protected TestHttpClient.Reply readPublic(String language, String token) {
        return browser().get("/api/public/findings?lang=" + language + "&preview=" + token);
    }

    protected static JsonNode json(TestHttpClient.Reply response) {
        return JSON.readTree(response.body());
    }

    protected static void expected(TestHttpClient.Reply response, HttpStatus status) {
        assertThat(response.status()).as(response.body()).isEqualTo(status.value());
    }

    /** Numéro de version actuel, lu comme le ferait l'écran d'administration. */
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

    /** Enregistre puis publie la saisie ; renvoie la réponse de publication. */
    protected TestHttpClient.Reply saveAndPublish(TestHttpClient browser, InputData input) {
        return publish(browser, saveAndReadVersion(browser, input));
    }

    /** Champs en erreur d'une réponse 422 : {@code chemin → message}. */
    protected static Map<String, String> fieldErrors(TestHttpClient.Reply response) {
        var errors = new LinkedHashMap<String, String>();
        json(response)
                .get("errors")
                .forEach(e ->
                        errors.put(e.get("field").asText(), e.get("message").asText()));
        return errors;
    }
}
