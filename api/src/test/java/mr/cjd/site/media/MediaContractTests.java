package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import mr.cjd.site.media.api.UsageMedia;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.yaml.snakeyaml.Yaml;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Le contrat `specs/003-gestion-medias/contracts/medias-api.yaml` décrit ce que l'API fait réellement : mêmes routes,
 * mêmes champs. Tant que springdoc n'est pas au socle, c'est ce test qui empêche le contrat de dériver (T070).
 */
class MediaContractTests extends MediaIntegrationTest {

    private static final Path CONTRACT = Path.of("../specs/003-gestion-medias/contracts/medias-api.yaml");
    private static final JsonMapper JSON = JsonMapper.builder().build();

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
    private static Map<String, Object> schema(Map<String, Object> contract, String name) {
        var components = (Map<String, Object>) contract.get("components");
        return (Map<String, Object>) ((Map<String, Object>) components.get("schemas")).get(name);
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
    void contractRoutesMatchApi() throws Exception {
        @SuppressWarnings("unchecked")
        var paths = (Map<String, Object>) contract().get("paths");
        var expected = new TreeSet<String>();
        paths.forEach((path, operations) -> ((Map<String, Object>) operations)
                .keySet().stream()
                        .filter(k ->
                                Set.of("get", "post", "patch", "delete", "put").contains(k))
                        .forEach(method -> expected.add(method.toUpperCase() + " " + path)));

        var real = new TreeSet<String>();
        mappings.getHandlerMethods().keySet().forEach(info -> {
            for (var reason : info.getPathPatternsCondition().getPatternValues()) {
                if (reason.startsWith("/api/admin/media")) {
                    for (RequestMethod method : info.getMethodsCondition().getMethods()) {
                        real.add(method.name() + " " + reason);
                    }
                }
            }
        });

        assertThat(real).as("routes /api/admin/medias de l'API").isEqualTo(expected);
    }

    @Test
    @SuppressWarnings("unchecked")
    void mediaFieldsAreThoseOfContract() throws Exception {
        var contract = contract();
        var browser = openSession("EDITOR").browser();
        var response = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1200, 800)), "ACTION");
        var media = JSON.readTree(response.body());
        var schemaMedia = schema(contract, "Media");

        assertThat(keys(media)).as("champs d'un média").isEqualTo(properties(schemaMedia));
        assertThat(keys(media)).containsAll(required(schemaMedia));
        assertThat(keys(media.get("variants").get(0)))
                .as("champs d'une version")
                .isEqualTo(properties(schema(contract, "Variant")));

        // Après un recadrage, la zone suit le schéma de recadrage.
        var cropped = browser.patch(
                "/api/admin/media/" + idDe(response),
                "{\"version\":%d,\"crop\":{\"x\":0,\"y\":0,\"w\":900,\"h\":600}}".formatted(versionDe(response)));
        assertThat(keys(JSON.readTree(cropped.body()).get("crop")))
                .as("champs d'un recadrage")
                .isEqualTo(properties(schema(contract, "Crop")));
    }

    @Test
    void contractEnumValuesMatchCode() throws Exception {
        @SuppressWarnings("unchecked")
        var slots = (List<String>) schema(contract(), "Slot").get("enum");

        assertThat(slots)
                .containsExactlyInAnyOrder(java.util.Arrays.stream(mr.cjd.site.media.domain.Slot.values())
                        .map(Enum::name)
                        .toArray(String[]::new));
    }

    @Test
    @SuppressWarnings("unchecked")
    void deletionConflictBodyFollowsContract() throws Exception {
        var browser = openSession("EDITOR").browser();
        var id = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(900, 600)), "ACTION"));
        usages.declare(id, new UsageMedia("ACTION", "42", "Distribution de fournitures"));

        var response = browser.call("DELETE", "/api/admin/media/" + id, "");

        // `ProblemeMediaUtilise` est un `allOf` : la forme d'un usage est dans le second élément.
        var allOf = (List<Map<String, Object>>)
                schema(contract(), "ProblemMediaUsed").get("allOf");
        var usagesField =
                (Map<String, Object>) ((Map<String, Object>) allOf.get(1).get("properties")).get("usages");
        var shape = new TreeSet<>(
                ((Map<String, Object>) ((Map<String, Object>) usagesField.get("items")).get("properties")).keySet());
        var body = JSON.readTree(response.body());
        assertThat(body.get("status").intValue()).isEqualTo(409);
        assertThat(keys(body.get("usages").get(0))).isEqualTo(shape);
    }

    @Test
    void patchAcceptsExactlyContractFields() throws Exception {
        @SuppressWarnings("unchecked")
        var expected = properties(schema(contract(), "ModificationMedia"));
        var browser = openSession("EDITOR").browser();
        var created = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(900, 600)), "ACTION");

        // Chaque champ du contrat est réellement pris en compte.
        var body =
                ("{\"version\":%d,\"altFr\":\"Français\",\"altAr\":\"عربي\",\"crop\":{\"x\":0,\"y\":0,\"w\":600,\"h\":400},"
                                + "\"featuredCrop\":{\"x\":0,\"y\":0,\"w\":640,\"h\":360}}")
                        .formatted(versionDe(created));
        assertThat(keys(JSON.readTree(body))).isEqualTo(expected);
        var response = browser.patch("/api/admin/media/" + idDe(created), body);

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body()).contains("\"altFr\":\"Français\"").contains("\"altAr\":\"عربي\"");
        assertThat(response.body()).contains("\"featuredCrop\":{\"x\":0,\"y\":0,\"w\":640,\"h\":360}");
        assertThat(JSON.readTree(response.body()).get("crop").get("w").intValue())
                .isEqualTo(600);
    }
}
