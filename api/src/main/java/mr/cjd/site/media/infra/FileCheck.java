package mr.cjd.site.media.infra;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.Set;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.domain.FileType;
import mr.cjd.site.media.domain.MediaErrors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.unit.DataSize;

/**
 * Premier contrôle d'un fichier reçu (R-06) : poids, type réel par les octets magiques, dimensions lues dans l'en-tête
 * <b>avant</b> tout décodage. Le {@code Content-Type} et l'extension annoncés par le navigateur sont ignorés.
 */
@Component
public class FileCheck {

    /** Résultat du contrôle : type réel et, hors SVG, dimensions déclarées par l'en-tête. */
    public record Check(FileType type, int width, int height) {}

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    private static final Set<String> HEIC_BRANDS =
            Set.of("heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1");

    static {
        SafeReaders.guarantee(); // jamais de décodage WebP natif sur un fichier reçu
    }

    private final DataSize maxWeight;
    private final long pixelsMax;

    FileCheck(
            @Value("${spring.servlet.multipart.max-file-size}") DataSize maxWeight,
            @Value("${cjd.media.pixels-max}") long pixelsMax) {
        this.maxWeight = maxWeight;
        this.pixelsMax = pixelsMax;
    }

    /**
     * @throws ApiError 413 trop lourd, 415 type refusé (dont HEIC), 422 image illisible ou trop grande
     */
    public Check check(byte[] bytes) {
        if (bytes.length > maxWeight.toBytes()) {
            throw ApiError.fileTooLarge(maxWeight);
        }
        var type = recognize(bytes);
        if (type == FileType.SVG) {
            return new Check(type, 0, 0);
        }
        var format = switch (type) {
            case JPEG -> "jpeg";
            case PNG -> "png";
            default -> "webp";
        };
        int[] dimensions = readDimensions(bytes, format);
        if ((long) dimensions[0] * dimensions[1] > pixelsMax) {
            throw MediaErrors.imageTooLarge(pixelsMax);
        }
        return new Check(type, dimensions[0], dimensions[1]);
    }

    private static FileType recognize(byte[] o) {
        if (o.length >= 3 && (o[0] & 0xFF) == 0xFF && (o[1] & 0xFF) == 0xD8 && (o[2] & 0xFF) == 0xFF) {
            return FileType.JPEG;
        }
        if (startsWith(o, PNG)) {
            return FileType.PNG;
        }
        if (o.length >= 12 && text(o, 0, 4).equals("RIFF") && text(o, 8, 4).equals("WEBP")) {
            return FileType.WEBP;
        }
        if (o.length >= 12 && text(o, 4, 4).equals("ftyp")) {
            if (HEIC_BRANDS.contains(text(o, 8, 4))) {
                throw MediaErrors.heic();
            }
            throw MediaErrors.typeNotAccepted();
        }
        if (looksLikeSvg(o)) {
            return FileType.SVG;
        }
        throw MediaErrors.typeNotAccepted();
    }

    /** Du texte qui contient une balise {@code <svg} dans ses premiers octets (la racine est vérifiée plus tard). */
    private static boolean looksLikeSvg(byte[] o) {
        var start = new String(o, 0, Math.min(o.length, 2048), StandardCharsets.UTF_8).stripLeading();
        if (start.startsWith("﻿")) {
            start = start.substring(1).stripLeading();
        }
        return start.startsWith("<") && start.contains("<svg");
    }

    private static int[] readDimensions(byte[] bytes, String format) {
        try (var stream = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            Iterator<ImageReader> readers = ImageIO.getImageReadersByFormatName(format);
            while (readers.hasNext()) {
                var reader = readers.next();
                try {
                    reader.setInput(stream, true, true);
                    return new int[] {reader.getWidth(0), reader.getHeight(0)};
                } catch (IOException | RuntimeException e) {
                    stream.seek(0); // essayer le lecteur suivant
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException e) {
            // tombe sur le refus ci-dessous
        }
        throw MediaErrors.imageUnreadable();
    }

    private static boolean startsWith(byte[] o, byte[] start) {
        if (o.length < start.length) {
            return false;
        }
        for (int i = 0; i < start.length; i++) {
            if (o[i] != start[i]) {
                return false;
            }
        }
        return true;
    }

    private static String text(byte[] o, int start, int length) {
        return new String(o, start, length, StandardCharsets.ISO_8859_1);
    }
}
