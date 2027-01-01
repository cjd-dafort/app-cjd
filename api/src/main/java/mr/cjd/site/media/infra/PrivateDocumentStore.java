package mr.cjd.site.media.infra;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.UUID;
import java.util.regex.Pattern;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.api.MediaStorage;
import mr.cjd.site.media.api.PrivateDocuments;
import mr.cjd.site.media.api.StoredDocument;
import mr.cjd.site.media.domain.FileType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.unit.DataSize;

/** Implémentation de {@link PrivateDocuments} sur le stockage des médias (ADR-0003), sous le préfixe privé. */
@Component
class PrivateDocumentStore implements PrivateDocuments {

    private static final Pattern FOLDER = Pattern.compile("^[a-z][a-z0-9-]{1,30}$");
    private static final byte[] PDF = "%PDF-".getBytes(StandardCharsets.US_ASCII);

    private final MediaStorage storage;
    private final FileCheck check;
    private final ImageProcessing images;
    private final Clock clock;
    private final DataSize maxWeight;

    PrivateDocumentStore(
            MediaStorage storage,
            FileCheck check,
            ImageProcessing images,
            Clock clock,
            @Value("${spring.servlet.multipart.max-file-size}") DataSize maxWeight) {
        this.storage = storage;
        this.check = check;
        this.images = images;
        this.clock = clock;
        this.maxWeight = maxWeight;
    }

    @Override
    public StoredDocument store(String folder, byte[] content) {
        if (!FOLDER.matcher(folder).matches()) {
            throw new IllegalArgumentException("Dossier privé invalide : " + folder);
        }
        if (content.length > maxWeight.toBytes()) {
            throw ApiError.fileTooLarge(maxWeight);
        }
        if (content.length == 0) {
            throw notAccepted();
        }
        byte[] bytes;
        String type;
        String extension;
        if (startsWith(content, PDF)) {
            bytes = content;
            type = "application/pdf";
            extension = "pdf";
        } else {
            FileType fileType;
            try {
                fileType = check.check(content).type();
            } catch (ApiError e) {
                if (e.status() == HttpStatus.UNSUPPORTED_MEDIA_TYPE
                        && !e.getMessage().contains("HEIC")) {
                    throw notAccepted();
                }
                throw e;
            }
            if (fileType == FileType.SVG) {
                throw notAccepted();
            }
            bytes = images.cleanPhoto(content, fileType);
            type = "image/jpeg";
            extension = "jpg";
        }
        var date = clock.instant().atZone(clock.getZone());
        var key = "private/%s/%04d/%02d/%s.%s"
                .formatted(folder, date.getYear(), date.getMonthValue(), UUID.randomUUID(), extension);
        storage.save(key, new ByteArrayInputStream(bytes), type);
        return new StoredDocument(key, type, bytes.length);
    }

    @Override
    public InputStream read(String key) {
        requirePrivate(key);
        return storage.read(key);
    }

    @Override
    public void delete(String key) {
        requirePrivate(key);
        storage.delete(key);
    }

    private static void requirePrivate(String key) {
        if (key == null || !key.startsWith("private/") || key.contains("..")) {
            throw new IllegalArgumentException("Clé de document privé invalide");
        }
    }

    private static ApiError notAccepted() {
        return new ApiError(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "Format non accepté",
                "Formats acceptés : photo (JPEG, PNG, WebP) ou PDF.");
    }

    private static boolean startsWith(byte[] content, byte[] prefix) {
        if (content.length < prefix.length) {
            return false;
        }
        for (int i = 0; i < prefix.length; i++) {
            if (content[i] != prefix[i]) {
                return false;
            }
        }
        return true;
    }

    @Override
    public <T> T decoding(java.util.function.Supplier<T> working) {
        return images.exclusive(working);
    }
}
