package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-001, SC-006 : 401 sans session, 403 pour un éditeur, synthèse publique préparée et publiée par l'administrateur. */
class ReportsAuthorizationTests extends ReportsIntegrationTest {

    private record Route(String method, String path, String body) {}

    private static List<Route> routes(UUID id) {
        var a = "/api/admin";
        return List.of(
                new Route("GET", a + "/reports/years", null),
                new Route("GET", a + "/reports/annual?year=2026", null),
                new Route("GET", a + "/reports/annual/export.csv?year=2026", null),
                new Route("GET", a + "/reports/dues?year=2026", null),
                new Route("GET", a + "/reports/dues/export.csv?year=2026", null),
                new Route("POST", a + "/reports/categories/export.xlsx?year=2026", "{\"ids\":[]}"),
                new Route("POST", a + "/reports/grants/export.pdf", "{\"ids\":[]}"),
                new Route("POST", a + "/reports/accounts/export.pdf?year=2026", "{\"ids\":[]}"),
                new Route("GET", a + "/grants", null),
                new Route("POST", a + "/grants", "{}"),
                new Route("GET", a + "/grants/" + id, null),
                new Route("PUT", a + "/grants/" + id, "{}"),
                new Route("DELETE", a + "/grants/" + id, null),
                new Route("GET", a + "/grants/" + id + "/agreement", null),
                new Route("GET", a + "/grants/" + id + "/report", null),
                new Route("GET", a + "/grants/" + id + "/report.pdf", null),
                new Route("GET", a + "/grants/" + id + "/report.xlsx", null),
                new Route("GET", a + "/grants/" + id + "/allocatable", null),
                new Route("POST", a + "/grants/" + id + "/allocations", "{}"),
                new Route("GET", a + "/allocations/options", null),
                new Route("GET", a + "/allocations/" + id, null),
                new Route("PUT", a + "/allocations/" + id, "{}"),
                new Route("GET", a + "/transparency", null),
                new Route("GET", a + "/transparency/2026", null),
                new Route("PUT", a + "/transparency/2026", "{}"),
                new Route("POST", a + "/transparency/2026/preview", "{}"),
                new Route("POST", a + "/transparency/2026/publish", "{}"),
                new Route("POST", a + "/transparency/2026/unpublish", "{}"));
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
        assertThat(editor.putFile(
                                "/api/admin/grants/" + UUID.randomUUID() + "/agreement",
                                "file",
                                "c.pdf",
                                "application/pdf",
                                pdf())
                        .status())
                .isEqualTo(403);
    }

    @Test
    void treasurerCannotPrepareNorPublishTheSynthesis() {
        var treasurer = openSession("TREASURER").browser();
        expected(treasurer.put("/api/admin/transparency/2026", "{}"), HttpStatus.FORBIDDEN);
        for (var action : List.of("preview", "publish", "unpublish")) {
            expected(treasurer.post("/api/admin/transparency/2026/" + action, "{}"), HttpStatus.FORBIDDEN);
        }
    }
}
