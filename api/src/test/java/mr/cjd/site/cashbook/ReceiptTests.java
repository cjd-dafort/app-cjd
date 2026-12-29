package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.Duration;
import java.time.Instant;
import javax.imageio.ImageIO;
import mr.cjd.site.cashbook.domain.TransactionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** FR-004, FR-007, US3-4 : justificatifs privés, formats, lecture protégée, purge des envois non joints. */
class ReceiptTests extends CashBookIntegrationTest {

    @Autowired
    TransactionService service;

    @Test
    void photoAndPdfAreStoredPrivatelyAndReadWithoutCache() throws Exception {
        var treasurer = openSession("TREASURER").browser();
        var photo = receipt(treasurer);
        var pdf = json(expected(
                treasurer.postFile(BASE + "/receipts", "file", "facture.pdf", "application/pdf", pdf()),
                HttpStatus.CREATED));
        assertThat(pdf.get("contentType").asString()).isEqualTo("application/pdf");

        var read = treasurer.getBytes(BASE + "/receipts/" + photo);
        assertThat(read.status()).isEqualTo(200);
        assertThat(read.header("Cache-Control")).contains("no-store").contains("private");
        assertThat(read.header("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(ImageIO.read(new java.io.ByteArrayInputStream(read.bytes()))).isNotNull();

        var key = jdbc.queryForObject(
                "select storage_key from cash_receipt where id = ?::uuid", String.class, photo.toString());
        assertThat(key).startsWith("private/receipts/");
        // jamais servi par /media (Caddy ne sert pas private/ non plus)
        assertThat(treasurer.getBytes("/media/" + key).status()).isIn(403, 404);
        // et jamais sans session
        assertThat(browser().getBytes(BASE + "/receipts/" + photo).status()).isEqualTo(401);
    }

    @Test
    void otherFormatsAreRefused() {
        var treasurer = openSession("TREASURER").browser();
        var svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>".getBytes();
        expected(
                treasurer.postFile(BASE + "/receipts", "file", "x.svg", "image/svg+xml", svg),
                HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        expected(
                treasurer.postFile(BASE + "/receipts", "file", "x.txt", "text/plain", "bonjour".getBytes()),
                HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    }

    @Test
    void photoLosesItsMetadata() throws Exception {
        var treasurer = openSession("TREASURER").browser();
        // JPEG avec un segment APP1 « Exif » ajouté à la main : il ne doit pas survivre au réencodage.
        var image = new BufferedImage(40, 30, BufferedImage.TYPE_INT_RGB);
        var out = new ByteArrayOutputStream();
        ImageIO.write(image, "jpg", out);
        var plain = out.toByteArray();
        var exif = "Exif\0\0GPS-SECRET".getBytes(java.nio.charset.StandardCharsets.ISO_8859_1);
        var withExif = new ByteArrayOutputStream();
        withExif.write(plain, 0, 2);
        withExif.write(0xFF);
        withExif.write(0xE1);
        withExif.write(0);
        withExif.write(exif.length + 2);
        withExif.write(exif);
        withExif.write(plain, 2, plain.length - 2);

        var id = json(expected(
                        treasurer.postFile(BASE + "/receipts", "file", "r.jpg", "image/jpeg", withExif.toByteArray()),
                        HttpStatus.CREATED))
                .get("id")
                .asString();
        var stored = treasurer.getBytes(BASE + "/receipts/" + id).bytes();
        assertThat(new String(stored, java.nio.charset.StandardCharsets.ISO_8859_1))
                .doesNotContain("GPS-SECRET");
    }

    @Test
    void unattachedReceiptsArePurgedAfter24Hours() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 1_000_000);
        var orphan = receipt(treasurer);
        var attached = receipt(treasurer);
        record(treasurer, expense(cash, 100, "Taxi", attached));
        jdbc.update(
                "update cash_receipt set uploaded_at = ?",
                java.sql.Timestamp.from(Instant.now().minus(Duration.ofDays(2))));

        assertThat(service.purgeUnattachedReceipts(Duration.ofHours(24))).isEqualTo(1);

        expected(treasurer.get(BASE + "/receipts/" + orphan), HttpStatus.NOT_FOUND);
        expected(treasurer.get(BASE + "/receipts/" + attached), HttpStatus.OK);
    }

    @Test
    void editCannotDropTheReceiptByChangingTheType() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var receipt = receipt(treasurer);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt)));

        var forged = with(
                with(expense(cash, 1500, "Cahiers", null), "type", "TRANSFER"),
                "receiptId",
                java.util.UUID.randomUUID().toString());
        expected(
                treasurer.put(BASE + "/transactions/" + expense, versioned(expense, body(forged))),
                HttpStatus.BAD_REQUEST);
        assertThat(json(treasurer.get(BASE + "/transactions/" + expense))
                        .get("receipt")
                        .get("id")
                        .asString())
                .isEqualTo(receipt.toString());
    }

    @Test
    void someoneElsesReceiptCannotBeAttached() {
        var treasurer = openSession("TREASURER").browser();
        var other = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var foreign = receipt(other);
        expected(
                treasurer.post(BASE + "/transactions", body(expense(cash, 900, "Stylos", foreign))),
                HttpStatus.BAD_REQUEST);
    }

    @Test
    void replacedReceiptIsKeptAndNeverPurged() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var first = receipt(treasurer);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", first)));
        admin.post(
                BASE + "/transactions/" + expense + "/reject", versioned(expense, "{\"reason\":\"Reçu illisible\"}"));
        var second = receipt(treasurer);
        expected(
                treasurer.put(
                        BASE + "/transactions/" + expense,
                        versioned(expense, body(expense(cash, 1500, "Cahiers", second)))),
                HttpStatus.OK);
        jdbc.update(
                "update cash_receipt set uploaded_at = ?",
                java.sql.Timestamp.from(Instant.now().minus(Duration.ofDays(3))));

        assertThat(service.purgeUnattachedReceipts(Duration.ofHours(24))).isZero();
        assertThat(jdbc.queryForObject(
                        "select replaced_from from cash_receipt where id = ?::uuid",
                        java.util.UUID.class,
                        first.toString()))
                .isEqualTo(expense);
        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> jdbc.update("delete from cash_receipt where id = ?::uuid", first.toString()))
                .isInstanceOf(org.springframework.dao.DataAccessException.class);

        // même par SQL direct : ni substitution du fichier, ni retour d'un justificatif remplacé au statut supprimable
        for (var tampering : java.util.List.of(
                "update cash_receipt set storage_key = 'private/receipts/autre.jpg' where id = ?::uuid",
                "update cash_receipt set replaced_from = null where id = ?::uuid")) {
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.update(tampering, first.toString()))
                    .isInstanceOf(org.springframework.dao.DataAccessException.class);
        }
        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> jdbc.update("update cash_receipt set size = 1 where id = ?::uuid", second.toString()))
                .isInstanceOf(org.springframework.dao.DataAccessException.class);

        // un justificatif remplacé ne justifie pas une seconde dépense
        expected(
                treasurer.post(BASE + "/transactions", body(expense(cash, 900, "Craies", first))),
                HttpStatus.BAD_REQUEST);
    }
    /** SPEC 013.2, US3 : lecture et téléchargement réservés au trésorier et à l'administrateur. */
    @Test
    void receiptIsReadAndDownloadedOnlyByTreasurerAndAdmin() {
        var treasurer = openSession("TREASURER").browser();
        var id = receipt(treasurer);
        var address = BASE + "/receipts/" + id;

        var inline = treasurer.getBytes(address);
        assertThat(inline.header("Content-Disposition")).startsWith("inline");

        var download = treasurer.getBytes(address + "?download=1");
        assertThat(download.status()).isEqualTo(200);
        assertThat(download.header("Content-Disposition")).startsWith("attachment");
        assertThat(download.header("Cache-Control")).contains("no-store").contains("private");
        assertThat(download.header("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(download.bytes()).isEqualTo(inline.bytes());

        assertThat(openSession("ADMIN")
                        .browser()
                        .getBytes(address + "?download=1")
                        .status())
                .isEqualTo(200);
        assertThat(openSession("EDITOR").browser().getBytes(address).status()).isEqualTo(403);
        assertThat(openSession("EDITOR")
                        .browser()
                        .getBytes(address + "?download=1")
                        .status())
                .isEqualTo(403);
        assertThat(browser().getBytes(address).status()).isEqualTo(401);
        assertThat(browser().getBytes(address + "?download=1").status()).isEqualTo(401);
    }

    /** SPEC 013.2, FR-010 : lire ou télécharger un justificatif n'écrit rien au journal d'activité. */
    @Test
    void readingAReceiptWritesNothingToTheActivityLog() {
        var treasurer = openSession("TREASURER").browser();
        var id = receipt(treasurer);
        var before = jdbc.queryForObject("select count(*) from audit_log", Long.class);
        treasurer.getBytes(BASE + "/receipts/" + id);
        treasurer.getBytes(BASE + "/receipts/" + id + "?download=1");
        assertThat(jdbc.queryForObject("select count(*) from audit_log", Long.class))
                .isEqualTo(before);
    }

    /** SPEC 013.2, US2 : la série d'une opération = justificatif actuel, puis versions remplacées (récentes d'abord). */
    @Test
    void receiptSeriesListsTheCurrentThenTheReplacedOnes() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var first = receipt(treasurer);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", first)));

        var single = json(expected(treasurer.get(BASE + "/transactions/" + expense), HttpStatus.OK));
        assertThat(single.get("receipts")).hasSize(1);
        assertThat(single.get("receipts").get(0).get("id").asString()).isEqualTo(first.toString());

        admin.post(
                BASE + "/transactions/" + expense + "/reject", versioned(expense, "{\"reason\":\"Reçu illisible\"}"));
        var second = receipt(treasurer);
        expected(
                treasurer.put(
                        BASE + "/transactions/" + expense,
                        versioned(expense, body(expense(cash, 1500, "Cahiers", second)))),
                HttpStatus.OK);

        var detail = json(expected(treasurer.get(BASE + "/transactions/" + expense), HttpStatus.OK));
        assertThat(detail.get("receipts")).hasSize(2);
        assertThat(detail.get("receipts").get(0).get("id").asString()).isEqualTo(second.toString());
        assertThat(detail.get("receipts").get(1).get("id").asString()).isEqualTo(first.toString());
        assertThat(detail.get("receipt").get("id").asString()).isEqualTo(second.toString());
        // la version remplacée reste lisible dans la visionneuse
        assertThat(treasurer.getBytes(BASE + "/receipts/" + first).status()).isEqualTo(200);
    }

    @Test
    void operationWithoutReceiptHasAnEmptySeries() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 1_000_000);
        var income = id(record(treasurer, income(cash, 2000, "Cotisation")));
        var detail = json(expected(treasurer.get(BASE + "/transactions/" + income), HttpStatus.OK));
        assertThat(detail.get("receipts")).isEmpty();
    }
}
