package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;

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

/** Base des tests d'intégration du bureau, des partenaires et des publics (SPEC 007). */
public abstract class TeamIntegrationTest extends MediaIntegrationTest {

    protected static final JsonMapper JSON = JsonMapper.builder().build();

    protected static JsonNode json(TestHttpClient.Reply response) {
        return JSON.readTree(response.body());
    }

    protected static void expected(TestHttpClient.Reply response, HttpStatus status) {
        assertThat(response.status()).as(response.body()).isEqualTo(status.value());
    }

    protected static String body(Map<String, ?> fields) {
        return JSON.writeValueAsString(fields);
    }

    protected static Map<String, Object> member(String name, String roleFr, String roleAr) {
        var m = new LinkedHashMap<String, Object>();
        m.put("name", name);
        m.put("role", Map.of("fr", roleFr == null ? "" : roleFr, "ar", roleAr == null ? "" : roleAr));
        return m;
    }

    protected UUID portrait(TestHttpClient browser) {
        var response = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(600, 600)), "PORTRAIT");
        expected(response, HttpStatus.CREATED);
        return idDe(response);
    }

    protected UUID logo(TestHttpClient browser) {
        var response = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(600, 600)), "PARTNER_LOGO");
        expected(response, HttpStatus.CREATED);
        return idDe(response);
    }

    protected UUID addMember(TestHttpClient browser, String name, String roleFr, String roleAr) {
        var response = browser.post("/api/admin/board-members", body(member(name, roleFr, roleAr)));
        expected(response, HttpStatus.CREATED);
        return UUID.fromString(json(response).get("id").asText());
    }

    protected UUID addPartner(TestHttpClient browser, String name, String link) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("name", name);
        fields.put("logoId", logo(browser).toString());
        fields.put("link", link);
        var response = browser.post("/api/admin/partners", body(fields));
        expected(response, HttpStatus.CREATED);
        return UUID.fromString(json(response).get("id").asText());
    }

    protected List<String> publicNames(String path) {
        var response = browser().get(path);
        expected(response, HttpStatus.OK);
        var names = new java.util.ArrayList<String>();
        json(response).forEach(n -> names.add(n.get("name").asText()));
        return names;
    }

    protected int version(TestHttpClient browser, String path) {
        var response = browser.get(path);
        expected(response, HttpStatus.OK);
        return json(response).get("version").asInt();
    }
}
