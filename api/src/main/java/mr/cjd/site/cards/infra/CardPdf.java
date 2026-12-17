package mr.cjd.site.cards.infra;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import javax.imageio.ImageIO;
import mr.cjd.site.cards.domain.CardPrint;
import mr.cjd.site.cards.domain.ClubIdentity;
import mr.cjd.site.cards.infra.CardRenderer.Edge;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.springframework.stereotype.Component;

/**
 * Fichiers de la carte (FR-007) : PDF d'une carte (recto puis verso, 89,6 × 58 mm avec fond perdu de 2 mm), image PNG
 * (recto au-dessus du verso) et planche A4 de 10 cartes (rectos, puis versos en ordre miroir, traits de coupe).
 */
@Component
public class CardPdf {

    /** Résolution du PDF d'une carte. */
    static final int CARD_DPI = 600;

    /** Résolution de la planche (10 cartes par face) et de l'image WhatsApp. */
    static final int SHEET_DPI = 300;

    public static final int PER_SHEET = 10;

    static final float MM = 72f / 25.4f;
    private static final float CARD_W = 85.6f;
    private static final float CARD_H = 54f;
    private static final float SHEET_X = (210f - 2 * CARD_W) / 2;
    private static final float SHEET_Y = (297f - 5 * CARD_H) / 2;
    private static final Color PAGE = new Color(0xF4F2EC);

    private final CardRenderer renderer;

    CardPdf(CardRenderer renderer) {
        this.renderer = renderer;
    }

    /** Une carte : page 1 recto, page 2 verso, au format carte + 2 mm de fond perdu de chaque côté. */
    public byte[] cardPdf(CardPrint card, ClubIdentity club) {
        try (var document = new PDDocument()) {
            var size = new PDRectangle((CARD_W + 4) * MM, (CARD_H + 4) * MM);
            for (var face : List.of(
                    renderer.recto(card, club, CARD_DPI, Edge.BLEED),
                    renderer.verso(card, club, CARD_DPI, Edge.BLEED))) {
                var page = new PDPage(size);
                document.addPage(page);
                try (var content = new PDPageContentStream(document, page)) {
                    content.drawImage(
                            LosslessFactory.createFromImage(document, face), 0, 0, size.getWidth(), size.getHeight());
                }
            }
            return save(document);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Image pour WhatsApp : recto au-dessus du verso, coins arrondis, sur fond clair. */
    public byte[] cardPng(CardPrint card, ClubIdentity club) {
        var recto = renderer.recto(card, club, SHEET_DPI, Edge.ROUNDED);
        var verso = renderer.verso(card, club, SHEET_DPI, Edge.ROUNDED);
        int pad = (int) Math.round(40 * SHEET_DPI / 254.0);
        int w = recto.getWidth() + 2 * pad;
        int h = recto.getHeight() + verso.getHeight() + 3 * pad;
        var image = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        var g = image.createGraphics();
        try {
            g.setColor(PAGE);
            g.fillRect(0, 0, w, h);
            g.drawImage(recto, pad, pad, null);
            g.drawImage(verso, pad, 2 * pad + recto.getHeight(), null);
        } finally {
            g.dispose();
        }
        try {
            var out = new ByteArrayOutputStream();
            ImageIO.write(image, "png", out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /**
     * Planches A4 : 2 colonnes × 5 lignes. Pour chaque lot de 10 cartes, une page de rectos puis une page de versos où
     * les colonnes sont inversées (impression recto-verso, retournement sur le grand côté).
     */
    public byte[] sheetPdf(List<CardPrint> cards, ClubIdentity club) {
        try (var document = new PDDocument()) {
            for (int start = 0; start < cards.size(); start += PER_SHEET) {
                var batch = cards.subList(start, Math.min(cards.size(), start + PER_SHEET));
                page(document, batch, club, false);
                page(document, batch, club, true);
            }
            return save(document);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private void page(PDDocument document, List<CardPrint> batch, ClubIdentity club, boolean verso) throws IOException {
        var page = new PDPage(PDRectangle.A4);
        document.addPage(page);
        try (var content = new PDPageContentStream(document, page)) {
            for (int i = 0; i < batch.size(); i++) {
                int row = i / 2;
                int col = i % 2;
                if (verso) {
                    col = 1 - col; // ordre miroir
                }
                var face = verso
                        ? renderer.verso(batch.get(i), club, SHEET_DPI, Edge.PLAIN)
                        : renderer.recto(batch.get(i), club, SHEET_DPI, Edge.PLAIN);
                float x = (SHEET_X + col * CARD_W) * MM;
                // PDF : origine en bas à gauche.
                float y = (297f - SHEET_Y - (row + 1) * CARD_H) * MM;
                content.drawImage(LosslessFactory.createFromImage(document, face), x, y, CARD_W * MM, CARD_H * MM);
            }
            cropMarks(content, (batch.size() + 1) / 2);
        }
    }

    /** Traits de coupe dans les marges, dans le prolongement des bords des cartes. */
    static void cropMarks(PDPageContentStream content, int rows) throws IOException {
        content.setStrokingColor(Color.BLACK);
        content.setLineWidth(0.25f);
        float gap = 2f;
        float length = 6f;
        float top = SHEET_Y;
        float bottom = SHEET_Y + rows * CARD_H;
        for (int col = 0; col <= 2; col++) {
            float x = SHEET_X + col * CARD_W;
            line(content, x, top - gap, x, top - gap - length);
            line(content, x, bottom + gap, x, bottom + gap + length);
        }
        float left = SHEET_X;
        float right = SHEET_X + 2 * CARD_W;
        for (int row = 0; row <= rows; row++) {
            float y = SHEET_Y + row * CARD_H;
            line(content, left - gap, y, left - gap - length, y);
            line(content, right + gap, y, right + gap + length, y);
        }
        content.stroke();
    }

    /** Trait en millimètres, origine en haut à gauche de la page A4. */
    private static void line(PDPageContentStream content, float x1, float y1, float x2, float y2) throws IOException {
        content.moveTo(x1 * MM, (297f - y1) * MM);
        content.lineTo(x2 * MM, (297f - y2) * MM);
    }

    private static byte[] save(PDDocument document) throws IOException {
        var out = new ByteArrayOutputStream();
        document.save(out);
        return out.toByteArray();
    }
}
