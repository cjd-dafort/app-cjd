package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.yaml.snakeyaml.Yaml;
import tools.jackson.databind.JsonNode;

/** Le contrat `specs/005-constat-resultats/contracts/findings-api.yaml` décrit ce que l'API fait réellement. */
class FindingsContractTests extends FindingsIntegrationTest {

    private static final Path CONTRACT = Path.of("../specs/005-constat-resultats/contracts/findings-api.yaml");

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;

    @SuppressWarnings("unchecked")
    private static Map<String, Object> contract() throws Exception {
        assertThat(CONTRACT)
                .as("contrat lu depuis le dépôt (dossier de travail : api/)")
                .exists();
        return new Yaml().load(Files.readString(CONTRACT));
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> schema(String name) throws Exception {
        var components = (Map<String, Object>) contract().get("components");
        return (Map<String, Object>) ((Map<String, Object>) components.get("schemas")).get(name);
    }

    @SuppressWarnings("unchecked")
    private static Set<String> properties(Map<String, Object> schema) {
        return new TreeSet<>(((Map<String, Object>) schema.get("properties")).keySet());
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> property(Map<String, Object> schema, String name) {
        return (Map<String, Object>) ((Map<String, Object>) schema.get("properties")).get(name);
    }

    @SuppressWarnings("unchecked")
    private static Set<String> itemProperties(Map<String, Object> schema, String name) {
        return properties((Map<String, Object>) property(schema, name).get("items"));
    }

    private static Set<String> keys(JsonNode node) {
        var keys = new TreeSet<String>();
        node.propertyNames().forEach(keys::add);
        return keys;
    }

    @Test
    @SuppressWarnings("unchecked")
    void contractRoutesMatchApi() throws Exception {
        var expected = new TreeSet<String>();
        ((Map<String, Object>) contract().get("paths"))
                .forEach((path, operations) -> ((Map<String, Object>) operations)
                        .keySet().stream()
                                .filter(k -> Set.of("get", "post", "patch", "delete", "put")
                                        .contains(k))
                                .forEach(method -> expected.add(method.toUpperCase() + " " + path)));
        var real = new TreeSet<String>();
        mappings.getHandlerMethods().keySet().forEach(info -> {
            for (var pattern : info.getPathPatternsCondition().getPatternValues()) {
                if (pattern.startsWith("/api/admin/findings") || pattern.startsWith("/api/public/findings")) {
                    for (RequestMethod method : info.getMethodsCondition().getMethods()) {
                        real.add(method.name() + " " + pattern);
                    }
                }
            }
        });

        assertThat(real).isEqualTo(expected);
    }

    @Test
    void publicDisplayFollowsContract() throws Exception {
        var schema = schema("FindingsDisplay");
        var admin = openSession("ADMIN").browser();
        assertThat(keys(json(readPublic("fr")))).isEqualTo(properties(schema));

        expected(saveAndPublish(admin, publishableInput()), HttpStatus.OK);
        var body = json(readPublic("fr"));

        assertThat(keys(body)).isEqualTo(properties(schema));
        assertThat(keys(body.get("keyFigures").get(0))).isEqualTo(itemProperties(schema, "keyFigures"));
        assertThat(keys(body.get("examResults").get(0))).isEqualTo(itemProperties(schema, "examResults"));
    }

    @Test
    void adminReadAndPublicationFollowContract() throws Exception {
        var schema = schema("FindingsAdmin");
        var admin = openSession("ADMIN").browser();
        var response = saveAndPublish(admin, publishableInput());
        expected(response, HttpStatus.OK);

        var body = json(readAdmin(admin));
        assertThat(keys(body)).isEqualTo(properties(schema));
        assertThat(keys(body.get("working"))).isEqualTo(properties(schema("FindingsContent")));
        assertThat(keys(body.get("working").get("keyFigures").get(0))).isEqualTo(properties(schema("KeyFigure")));
        assertThat(keys(body.get("working").get("examResults").get(0))).isEqualTo(properties(schema("ExamResult")));
        assertThat(keys(json(response))).containsExactlyInAnyOrder("findings", "warnings");
        assertThat(keys(json(response).get("findings"))).isEqualTo(properties(schema));
    }

    @Test
    void inputSentByScreenFollowsContract() throws Exception {
        var body = JSON.readTree(publishableInput().version(0).json());

        assertThat(keys(body)).isEqualTo(properties(schema("FindingsInput")));
    }

    @Test
    @SuppressWarnings("unchecked")
    void rejectionFollowsProblemSchema() throws Exception {
        var admin = openSession("ADMIN").browser();

        var refusal = save(admin, publishableInput().version(0).examResult(9, 2, "x", "y"));

        expected(refusal, HttpStatus.UNPROCESSABLE_CONTENT);
        var problemProperties = properties(schema("Problem"));
        assertThat(problemProperties).containsAll(keys(json(refusal)));
        var errorShape =
                (Map<String, Object>) property(schema("Problem"), "errors").get("items");
        assertThat(keys(json(refusal).get("errors").get(0))).isEqualTo(properties(errorShape));
        assertThat(properties(schema("BilingualText"))).containsExactlyInAnyOrder("fr", "ar");
    }
}
