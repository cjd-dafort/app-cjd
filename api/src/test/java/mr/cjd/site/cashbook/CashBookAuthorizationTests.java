package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-008, FR-013, SC-003 : 401 sans session, 403 pour un éditeur, routes de décision réservées à l'administrateur. */
class CashBookAuthorizationTests extends CashBookIntegrationTest {

    private record Route(String method, String path, String body) {}

    private static List<Route> routes(UUID id) {
        return List.of(
                new Route("GET", BASE + "/accounts", null),
                new Route("POST", BASE + "/accounts", "{\"name\":\"X\",\"type\":\"CASH\",\"openingBalance\":0}"),
                new Route("PATCH", BASE + "/accounts/" + id, "{\"active\":false}"),
                new Route("DELETE", BASE + "/accounts/" + id, null),
                new Route("GET", BASE + "/counts", null),
                new Route("POST", BASE + "/counts", "{}"),
                new Route("GET", BASE + "/closings", null),
                new Route("GET", BASE + "/closings/2026-01/checks", null),
                new Route("POST", BASE + "/closings/2026-01", "{}"),
                new Route("GET", BASE + "/categories", null),
                new Route(
                        "POST", BASE + "/categories", "{\"nameFr\":\"X\",\"nameAr\":\"X\",\"direction\":\"EXPENSE\"}"),
                new Route("PATCH", BASE + "/categories/" + id, "{\"active\":false}"),
                new Route("DELETE", BASE + "/categories/" + id, null),
                new Route("GET", BASE + "/receipts/" + id, null),
                new Route("GET", BASE + "/transactions", null),
                new Route("GET", BASE + "/transactions?q=taxi&tab=EXPENSE&sort=AMOUNT,asc", null),
                new Route("GET", BASE + "/transactions/ids", null),
                new Route("POST", BASE + "/transactions/export.xlsx", "{}"),
                new Route("POST", BASE + "/transactions/export.pdf", "{}"),
                new Route("POST", BASE + "/transactions/bulk-validation/preview", "{\"ids\":[\"" + id + "\"]}"),
                new Route(
                        "POST",
                        BASE + "/transactions/bulk-validation",
                        "{\"items\":[{\"id\":\"" + id + "\",\"version\":0}]}"),
                new Route("GET", BASE + "/transactions/export.csv", null),
                new Route("POST", BASE + "/transactions", "{}"),
                new Route("GET", BASE + "/transactions/" + id, null),
                new Route("PUT", BASE + "/transactions/" + id, "{}"),
                new Route("POST", BASE + "/transactions/" + id + "/validate", "{}"),
                new Route("POST", BASE + "/transactions/" + id + "/reject", "{\"reason\":\"x\"}"),
                new Route("POST", BASE + "/transactions/" + id + "/cancel", "{\"reason\":\"x\"}"));
    }

    @Test
    void everyRouteRespondsWith401WithoutSession() {
        for (var route : routes(UUID.randomUUID())) {
            var response = browser().call(route.method(), route.path(), route.body() == null ? "" : route.body());
            assertThat(response.status())
                    .as(route.method() + " " + route.path())
                    .isEqualTo(401);
        }
        var upload = browser().postFile(BASE + "/receipts", "file", "r.jpg", "image/jpeg", jpeg());
        assertThat(upload.status()).isIn(401, 403);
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
        expected(editor.postFile(BASE + "/receipts", "file", "r.jpg", "image/jpeg", jpeg()), HttpStatus.FORBIDDEN);
    }

    @Test
    void treasurerCannotDecideNorManageCategories() {
        var treasurer = openSession("TREASURER").browser();
        var id = UUID.randomUUID();
        for (var path : List.of("/validate", "/reject", "/cancel")) {
            expected(treasurer.post(BASE + "/transactions/" + id + path, "{\"reason\":\"x\"}"), HttpStatus.FORBIDDEN);
        }
        expected(
                treasurer.post(BASE + "/transactions/bulk-validation/preview", "{\"ids\":[\"" + id + "\"]}"),
                HttpStatus.FORBIDDEN);
        expected(
                treasurer.post(
                        BASE + "/transactions/bulk-validation", "{\"items\":[{\"id\":\"" + id + "\",\"version\":0}]}"),
                HttpStatus.FORBIDDEN);
        expected(
                treasurer.post(
                        BASE + "/categories",
                        body(Map.of("nameFr", "Transport", "nameAr", "نقل", "direction", "EXPENSE"))),
                HttpStatus.FORBIDDEN);
        expected(treasurer.patch(BASE + "/categories/" + DONATION, "{\"active\":false}"), HttpStatus.FORBIDDEN);
        expected(treasurer.get(BASE + "/categories"), HttpStatus.OK);
        expected(treasurer.get(BASE + "/accounts"), HttpStatus.OK);
    }

    @Test
    void treasurerHasNoAccessToEditorialContent() {
        var treasurer = openSession("TREASURER").browser();
        for (var path : List.of(
                "/api/admin/news",
                "/api/admin/actions",
                "/api/admin/media",
                "/api/admin/messages",
                "/api/admin/settings",
                "/api/admin/users")) {
            expected(treasurer.get(path), HttpStatus.FORBIDDEN);
        }
    }

    @Test
    void noCashDataUnderThePublicApi() {
        var admin = openSession("ADMIN").browser();
        account(admin, "Espèces", "CASH", 5000);
        for (var path : List.of("/api/public/cashbook", "/api/public/cashbook/accounts", "/api/public/transactions")) {
            var response = browser().get(path);
            assertThat(response.status()).as(path).isIn(401, 403, 404);
            assertThat(response.body()).doesNotContain("Espèces");
        }
    }
}
