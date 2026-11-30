package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import mr.cjd.site.common.PublicationStatus;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.yaml.snakeyaml.Yaml;
import tools.jackson.databind.JsonNode;

/**
 * Le contrat `specs/004-page-accueil/contracts/accroche-api.yaml` décrit ce que l'API fait réellement : mêmes routes,
 * mêmes champs. Tant que springdoc n'est pas au socle, c'est ce test qui empêche le contrat de dériver (T071).
 */
class HeroContractTests extends HeroIntegrationTest {

    private static final Path CONTRACT = Path.of("../specs/004-page-accueil/contracts/accroche-api.yaml");

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;

    @SuppressWarnings("unchecked")
    private static Map<String, Object> contract() throws Exception {
        assertThat(CONTRACT)
                .as("le contrat est lu depuis le dépôt (dossier de travail : api/)")
                .exists();
        return new Yaml().load(Files.readString(CONTRACT));
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> schema(String name) throws Exception {
        var components = (Map<String, Object>) contract().get("components");
        return (Map<String, Object>) ((Map<String, Object>) components.get("schemas")).get(name);
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> underScheme(Map<String, Object> schema, String property) {
        return (Map<String, Object>) ((Map<String, Object>) schema.get("properties")).get(property);
    }

    @SuppressWarnings("unchecked")
    private static Set<String> properties(Map<String, Object> schema) {
        return new TreeSet<>(((Map<String, Object>) schema.get("properties")).keySet());
    }

    @SuppressWarnings("unchecked")
    private static Set<String> required(Map<String, Object> schema) {
        return new TreeSet<>((List<String>) schema.getOrDefault("required", List.of()));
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
            for (var reason : info.getPathPatternsCondition().getPatternValues()) {
                if (reason.startsWith("/api/admin/hero") || reason.startsWith("/api/public/hero")) {
                    for (RequestMethod method : info.getMethodsCondition().getMethods()) {
                        real.add(method.name() + " " + reason);
                    }
                }
            }
        });

        assertThat(real).as("routes de l'accroche").isEqualTo(expected);
        assertThat(expected)
                .containsExactlyInAnyOrder(
                        "GET /api/public/hero",
                        "GET /api/admin/hero",
                        "PUT /api/admin/hero",
                        "POST /api/admin/hero/publish",
                        "GET /api/admin/hero/preview");
    }

    @Test
    void publicDisplayFollowsContractWithAndWithoutPhoto() throws Exception {
        var schema = schema("HeroDisplay");
        var admin = openSession("ADMIN").browser();

        var empty = json(readPublic("fr"));
        assertThat(keys(empty)).as("champs de l'affichage public").isEqualTo(properties(schema));
        assertThat(keys(empty)).containsAll(required(schema));

        expected(publish(admin, saveAndReadVersion(admin, publishableInput())), HttpStatus.OK);
        var published = json(readPublic("fr"));
        assertThat(keys(published)).isEqualTo(properties(schema));
        assertThat(keys(published.get("photo")))
                .as("champs d'une image publique")
                .isEqualTo(properties(schema("PublicImage")));
    }

    @Test
    void adminReadFollowsContract() throws Exception {
        var schema = schema("HeroAdmin");
        var admin = openSession("ADMIN").browser();
        expected(publish(admin, saveAndReadVersion(admin, publishableInput())), HttpStatus.OK);

        var body = json(readAdmin(admin));

        assertThat(keys(body)).as("champs de l'accroche d'administration").isEqualTo(properties(schema));
        assertThat(keys(body)).containsAll(required(schema));
        assertThat(keys(body.get("working")))
                .as("champs de la version de travail")
                .isEqualTo(properties(underScheme(schema, "working")));
        assertThat(keys(body.get("arCompleteness")))
                .as("champs de la complétude arabe")
                .isEqualTo(properties(underScheme(schema, "arCompleteness")));
    }

    @Test
    @SuppressWarnings("unchecked")
    void contractStatusValuesMatchCode() throws Exception {
        var status = (List<String>) underScheme(schema("HeroAdmin"), "status").get("enum");

        assertThat(status)
                .containsExactlyInAnyOrder(java.util.Arrays.stream(PublicationStatus.values())
                        .filter(s -> s != PublicationStatus.SCHEDULED) // propre aux actualités (SPEC 010)
                        .map(Enum::name)
                        .toArray(String[]::new));
    }

    @Test
    void inputSentByScreenFollowsContract() throws Exception {
        var schema = schema("HeroInput");

        var body = JSON.readTree(frenchInput().version(0).json());

        assertThat(keys(body)).as("champs de la saisie").isEqualTo(properties(schema));
        assertThat(keys(body)).containsAll(required(schema));
        assertThat(keys(body.get("title")))
                .as("champs d'un texte bilingue")
                .isEqualTo(properties(schema("BilingualText")));
    }

    @Test
    void publicationFollowsContractWithWarning() throws Exception {
        var schema = schema("PublicationResult");
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(admin, publishableInput().button1("Faire un don", null));

        var response = publish(admin, version);

        expected(response, HttpStatus.OK);
        var body = json(response);
        assertThat(keys(body)).as("champs du résultat de publication").isEqualTo(properties(schema));
        assertThat(body.get("warnings")).isNotEmpty();
        @SuppressWarnings("unchecked")
        var shape = properties((Map<String, Object>)
                ((Map<String, Object>) underScheme(schema, "warnings").get("items")));
        assertThat(keys(body.get("warnings").get(0)))
                .as("champs d'un avertissement")
                .isEqualTo(shape);
        assertThat(keys(body.get("hero")))
                .as("l'accroche renvoyée par la publication")
                .isEqualTo(properties(schema("HeroAdmin")));
    }

    @Test
    void previewLinkFollowsContract() throws Exception {
        var admin = openSession("ADMIN").browser();

        var response = admin.get("/api/admin/hero/preview?lang=fr");

        expected(response, HttpStatus.OK);
        assertThat(keys(json(response))).as("champs du lien d'aperçu").isEqualTo(properties(schema("PreviewLink")));
    }

    @Test
    void rejectionsFollowProblemSchema() throws Exception {
        var schema = schema("Problem");
        var admin = openSession("ADMIN").browser();

        var refusal = save(admin, frenchInput().version(0).button1("b".repeat(25), "ب"));

        expected(refusal, HttpStatus.UNPROCESSABLE_CONTENT);
        var body = json(refusal);
        assertThat(keys(body)).containsAll(required(schema));
        assertThat(body.get("errors").get(0).propertyNames()).containsExactlyInAnyOrder("field", "message");
    }
}
