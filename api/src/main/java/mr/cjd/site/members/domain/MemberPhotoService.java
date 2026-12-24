package mr.cjd.site.members.domain;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import javax.imageio.ImageIO;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.api.PrivateDocuments;
import mr.cjd.site.members.api.MemberNumbers;
import mr.cjd.site.members.infra.MemberRepository;
import net.coobird.thumbnailator.Thumbnails;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Photo du membre pour sa carte (SPEC 021, US1-4, FR-010) : recadrée en carré, 512 px, JPEG sans métadonnée, rangée
 * dans l'espace privé des médias ; jamais servie sous une adresse publique stable.
 */
@Service
public class MemberPhotoService {

    static final String FOLDER = "member-photos";
    static final int SIZE = 512;

    private final MemberRepository members;
    private final PrivateDocuments documents;
    private final ApplicationEventPublisher events;
    private final java.time.Clock clock;

    MemberPhotoService(
            MemberRepository members,
            PrivateDocuments documents,
            ApplicationEventPublisher events,
            java.time.Clock clock) {
        this.members = members;
        this.documents = documents;
        this.events = events;
        this.clock = clock;
    }

    /** Recadrage carré en pixels de l'image telle que le navigateur l'affiche (orientation EXIF appliquée). */
    public record Square(int x, int y, int size) {}

    @Transactional
    public void replace(UUID memberId, byte[] content, Square square, UUID author) {
        var member = members.findById(memberId).orElseThrow(() -> MemberErrors.notFound("Membre"));
        // 1. Contrôle par les octets, redressement EXIF, JPEG sans métadonnée (PrivateDocuments).
        var cleaned = documents.store(FOLDER, content);
        byte[] square512;
        try {
            if (!"image/jpeg".equals(cleaned.contentType())) {
                throw notAPhoto();
            }
            square512 = crop(read(cleaned.key()), square);
        } finally {
            documents.delete(cleaned.key());
        }
        // 2. Photo carrée définitive.
        var stored = documents.store(FOLDER, square512);
        var previous = member.replacePhoto(stored.key(), clock.instant());
        members.flush();
        MemberService.afterCommitOrRollback(
                () -> {
                    if (previous != null) {
                        documents.delete(previous);
                    }
                },
                () -> documents.delete(stored.key()));
        log(author, "member.photo.updated", member, "Photo d'un membre modifiée");
    }

    @Transactional
    public void remove(UUID memberId, UUID author) {
        var member = members.findById(memberId).orElseThrow(() -> MemberErrors.notFound("Membre"));
        var previous = member.replacePhoto(null, clock.instant());
        members.flush();
        if (previous != null) {
            MemberService.afterCommit(() -> documents.delete(previous));
            log(author, "member.photo.removed", member, "Photo d'un membre retirée");
        }
    }

    @Transactional(readOnly = true)
    public Optional<byte[]> read(UUID memberId) {
        return members.findById(memberId).map(Member::getPhotoKey).map(this::readBytes);
    }

    private byte[] readBytes(String key) {
        try (InputStream in = documents.read(key)) {
            return in.readAllBytes();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Au-delà, l'image n'est pas décodée : une petite image très compressée occuperait des Go en mémoire. */
    static final long MAX_PIXELS = 40_000_000L;

    private BufferedImage read(String key) {
        try (InputStream in = documents.read(key);
                var stream = ImageIO.createImageInputStream(in)) {
            var readers = stream == null ? null : ImageIO.getImageReaders(stream);
            if (readers == null || !readers.hasNext()) {
                throw notAPhoto();
            }
            var reader = readers.next();
            try {
                reader.setInput(stream, true, true);
                if ((long) reader.getWidth(0) * reader.getHeight(0) > MAX_PIXELS) {
                    throw new ApiError(
                            HttpStatus.UNPROCESSABLE_CONTENT,
                            "Photo trop grande",
                            "La photo dépasse 40 mégapixels : réduisez-la avant de l'envoyer.");
                }
                var image = reader.read(0);
                if (image == null) {
                    throw notAPhoto();
                }
                return image;
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            throw notAPhoto();
        }
    }

    static byte[] crop(BufferedImage image, Square square) {
        if (square == null) {
            // Sans recadrage : carré centré.
            int side = Math.min(image.getWidth(), image.getHeight());
            square = new Square((image.getWidth() - side) / 2, (image.getHeight() - side) / 2, side);
        }
        if (square.size() < 64
                || square.x() < 0
                || square.y() < 0
                || square.x() + square.size() > image.getWidth()
                || square.y() + square.size() > image.getHeight()) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Recadrage invalide",
                    "Le cadre doit être un carré d'au moins 64 px, entièrement dans la photo.",
                    null,
                    List.of(new ApiError.FieldError("crop", "Recadrage invalide")));
        }
        try {
            var out = new ByteArrayOutputStream();
            Thumbnails.of(image)
                    .sourceRegion(square.x(), square.y(), square.size(), square.size())
                    .size(SIZE, SIZE)
                    .outputFormat("jpg")
                    .outputQuality(0.85)
                    .toOutputStream(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static ApiError notAPhoto() {
        return new ApiError(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Format refusé", "Choisissez une photo JPEG, PNG ou WebP.");
    }

    private void log(UUID author, String action, Member member, String label) {
        events.publishEvent(new ActivityPerformed(
                        author, action, MemberService.TYPE, member.getId().toString(), label, clock.instant())
                .withDetail(MemberNumbers.orUnnamed(member.getMemberNumber())));
    }
}
