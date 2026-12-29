package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 014, FR-002, SC-003 (T012) : 401 sans session, 403 pour un éditeur, routes réservées à l'administrateur. */
class MembersAuthorizationTests extends MembersIntegrationTest {

    private record Route(String method, String path, String body) {}

    private static List<Route> routes(UUID id) {
        return List.of(
                new Route("GET", MEMBERS, null),
                new Route("GET", MEMBERS + "/export.xlsx", null),
                new Route("POST", MEMBERS + "/export.xlsx", "{}"),
                new Route("POST", MEMBERS, "{}"),
                new Route("GET", MEMBERS + "/" + id, null),
                new Route("PATCH", MEMBERS + "/" + id, "{}"),
                new Route("DELETE", MEMBERS + "/" + id, null),
                new Route("POST", MEMBERS + "/" + id + "/anonymize", "{}"),
                new Route("GET", MEMBERS + "/" + id + "/export", null),
                new Route("GET", DUES, null),
                new Route("GET", DUES + "/export.csv", null),
                new Route("POST", DUES + "/export.csv", "{}"),
                new Route("GET", DUES + "/scales/2026", null),
                new Route("PUT", DUES + "/scales/2026", "{}"),
                new Route("GET", DUES + "/scales/2026/correction?category=STUDENT&amount=5", null),
                new Route("POST", DUES + "/scales/2026/correction", "{}"),
                new Route("PUT", DUES + "/" + id + "/2026/exception", "{}"),
                new Route("DELETE", DUES + "/" + id + "/2026/exception", null),
                new Route("GET", DUES + "/" + id + "/2026", null),
                new Route("POST", DUES + "/" + id + "/2026/payments", "{}"),
                new Route("GET", DUES + "/" + id + "/2026/reminder", null),
                new Route("POST", DUES + "/" + id + "/2026/reminders", "{}"),
                new Route("GET", DUES + "/payments/" + id + "/receipt.pdf", null),
                new Route("GET", DUES + "/payments/" + id + "/message", null),
                new Route("POST", DUES + "/payments/" + id + "/cancel", "{}"));
    }

    @Test
    void everyRouteRespondsWith401WithoutSession() {
        for (var route : routes(UUID.randomUUID())) {
            var response = browser().call(route.method(), route.path(), route.body() == null ? "" : route.body());
            assertThat(response.status())
                    .as(route.method() + " " + route.path())
                    .isEqualTo(401);
        }
    }

    @Test
    void editorIsRefusedEverywhere() {
        var editor = openSession("EDITOR").browser();
        for (var route : routes(UUID.randomUUID())) {
            var response = editor.call(route.method(), route.path(), route.body() == null ? "" : route.body());
            assertThat(response.status())
                    .as(route.method() + " " + route.path())
                    .isEqualTo(403);
        }
    }

    @Test
    void treasurerCannotSetScaleCancelPaymentsNorAnonymize() {
        var treasurer = openSession("TREASURER").browser();
        var id = UUID.randomUUID();
        expected(treasurer.put(DUES + "/scales/2026", "{\"amount\":500}"), HttpStatus.FORBIDDEN);
        expected(treasurer.post(DUES + "/payments/" + id + "/cancel", "{\"reason\":\"x\"}"), HttpStatus.FORBIDDEN);
        expected(treasurer.post(MEMBERS + "/" + id + "/anonymize", "{}"), HttpStatus.FORBIDDEN);
        expected(treasurer.get(MEMBERS), HttpStatus.OK);
        expected(treasurer.get(DUES), HttpStatus.OK);
    }
}
