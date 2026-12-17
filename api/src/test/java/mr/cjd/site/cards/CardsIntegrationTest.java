package mr.cjd.site.cards;

import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.members.MembersIntegrationTest;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Base des tests de la SPEC 021 : membres éligibles, génération par l'API. */
abstract class CardsIntegrationTest extends MembersIntegrationTest {

    static final String CARDS = "/api/admin/cards";

    /** Membre exonéré pour l'exercice en cours : éligible quelle que soit la date du jour. */
    UUID eligibleMember(TestHttpClient admin, String name) {
        currentScale(admin, 300);
        var id = member(admin, name);
        var path = DUES + "/" + id + "/" + currentYear() + "/exception";
        expected(admin.put(path, body(Map.of("amount", 0, "reason", "Décision du bureau"))), HttpStatus.NO_CONTENT);
        return id;
    }

    TestHttpClient.Reply generate(TestHttpClient browser, UUID member) {
        return browser.post(MEMBERS + "/" + member + "/cards", "{}");
    }

    JsonNode generated(TestHttpClient browser, UUID member) {
        return json(expected(generate(browser, member), HttpStatus.CREATED));
    }

    /** Une photo JPEG assez grande pour être recadrée. */
    static byte[] portrait() {
        try {
            var image = new java.awt.image.BufferedImage(300, 400, java.awt.image.BufferedImage.TYPE_INT_RGB);
            var g = image.createGraphics();
            g.setColor(java.awt.Color.ORANGE);
            g.fillRect(50, 50, 200, 300);
            g.dispose();
            var out = new java.io.ByteArrayOutputStream();
            javax.imageio.ImageIO.write(image, "jpg", out);
            return out.toByteArray();
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }
}
