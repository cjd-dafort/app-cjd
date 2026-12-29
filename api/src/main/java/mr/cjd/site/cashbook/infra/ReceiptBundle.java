package mr.cjd.site.cashbook.infra;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.cashbook.domain.CashReceipt;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.api.PrivateDocuments;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.multipdf.PDFMergerUtility;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.JPEGFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/** « Justificatifs PDF » (SPEC 013.6) : photos et PDF d'une sélection dans un seul document. */
@Component
public class ReceiptBundle {

    /** Le document tient en mémoire : au-delà, l'utilisateur réduit sa sélection. */
    public static final int MAX_FILES = 100;

    public static final long MAX_BYTES = 100L * 1024 * 1024;

    private static final float MARGIN = 36;

    private final PrivateDocuments documents;

    ReceiptBundle(PrivateDocuments documents) {
        this.documents = documents;
    }

    public byte[] merge(List<CashReceipt> receipts) {
        var sources = new ArrayList<PDDocument>();
        try (var target = new PDDocument();
                var out = new ByteArrayOutputStream()) {
            var merger = new PDFMergerUtility();
            for (var receipt : receipts) {
                try (InputStream in = documents.read(receipt.getStorageKey())) {
                    if ("application/pdf".equals(receipt.getContentType())) {
                        var source = Loader.loadPDF(in.readAllBytes());
                        sources.add(source); // fermé après l'enregistrement : ses pages en dépendent
                        merger.appendDocument(target, source);
                    } else {
                        addPhoto(target, in);
                    }
                }
            }
            target.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Justificatif illisible",
                    "Un justificatif de la sélection est illisible (PDF protégé ou abîmé) : retirez son opération.");
        } finally {
            for (var source : sources) {
                try {
                    source.close();
                } catch (IOException e) {
                    // le document réuni est déjà écrit
                }
            }
        }
    }

    private static void addPhoto(PDDocument target, InputStream in) throws IOException {
        var image = JPEGFactory.createFromStream(target, in);
        var page = new PDPage(PDRectangle.A4);
        target.addPage(page);
        float width = PDRectangle.A4.getWidth() - 2 * MARGIN;
        float height = PDRectangle.A4.getHeight() - 2 * MARGIN;
        float scale = Math.min(1, Math.min(width / image.getWidth(), height / image.getHeight()));
        float w = image.getWidth() * scale;
        float h = image.getHeight() * scale;
        try (var content = new PDPageContentStream(target, page)) {
            content.drawImage(image, MARGIN + (width - w) / 2, MARGIN + height - h, w, h);
        }
    }
}
