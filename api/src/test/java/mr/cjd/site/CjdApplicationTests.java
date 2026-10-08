package mr.cjd.site;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Démarre l'application complète sur un vrai PostgreSQL 18 (Testcontainers, Docker requis). */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class CjdApplicationTests {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:18");

    @Value("${local.server.port}")
    int port;

    private final HttpClient client = HttpClient.newHttpClient();

    private HttpResponse<String> get(String chemin) throws Exception {
        return client.send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + chemin))
                        .build(),
                HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void lApiPubliqueRepondSansSession() throws Exception {
        var reponse = get("/api/public/ping");
        assertThat(reponse.statusCode()).isEqualTo(200);
        assertThat(reponse.body()).contains("ok");
    }

    @Test
    void lApiAdminRefuseUneRequeteSansSession() throws Exception {
        assertThat(get("/api/admin/quoi-que-ce-soit").statusCode()).isIn(401, 403);
    }

    @Test
    void laSondeDeSanteEstPublique() throws Exception {
        assertThat(get("/actuator/health/readiness").statusCode()).isEqualTo(200);
    }
}
