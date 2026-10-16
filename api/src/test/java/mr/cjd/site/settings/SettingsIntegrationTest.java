package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.auth.TestHttpClient;
import org.springframework.http.HttpStatus;

/** Base des tests de paramètres : un administrateur connecté et des raccourcis d'appel. */
abstract class SettingsIntegrationTest extends AuthIntegrationTest {

    protected TestHttpClient admin() {
        return openSession("ADMIN").browser();
    }

    /** Corps JSON {@code {"values":{...}}} ; une valeur {@code null} vide le paramètre. */
    protected static String batch(Map<String, String> values) {
        var sb = new StringBuilder("{\"values\":{");
        var first = true;
        for (var e : values.entrySet()) {
            if (!first) {
                sb.append(',');
            }
            first = false;
            sb.append('"').append(e.getKey()).append("\":");
            sb.append(e.getValue() == null ? "null" : "\"" + e.getValue().replace("\"", "\\\"") + "\"");
        }
        return sb.append("}}").toString();
    }

    protected static String batch(String key, String value) {
        return batch(new java.util.LinkedHashMap<>(java.util.Collections.singletonMap(key, value)));
    }

    protected TestHttpClient.Reply save(TestHttpClient browser, String key, String value) {
        return browser.put("/api/admin/settings", batch(key, value));
    }

    protected TestHttpClient.Reply publicItem(String language) {
        return browser().get("/api/public/settings?lang=" + language);
    }

    protected String dbValue(String key) {
        return jdbc.queryForObject("select value from setting where key = ?", String.class, key);
    }

    protected static void assertStatus(TestHttpClient.Reply response, HttpStatus expected) {
        assertThat(response.status()).as(response.body()).isEqualTo(expected.value());
    }
}
