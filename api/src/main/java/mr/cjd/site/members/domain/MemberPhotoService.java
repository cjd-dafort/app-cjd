package mr.cjd.site.members.domain;

import java.awt.Dimension;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.media.api.PrivateDocuments;
import mr.cjd.site.members.infra.MemberPhotoUndoRepository;
import mr.cjd.site.members.infra.MemberRepository;
import net.coobird.thumbnailator.Thumbnails;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.unit.DataSize;

/**
 * Photo du membre pour sa carte (SPEC 021, FR-010 ; SPEC 021.2) : l'original sans métadonnées et sa version cadrée en
 * 4:5, dans l'espace privé des médias ; jamais servie sous une adresse publique stable.
 */
@Service
public class MemberPhotoService {

    static final String FOLDER = "member-photos";
    static final int WIDTH = 512;
    static final int HEIGHT = 640;
    static final int MIN_CROP_WIDTH = 64;
    static final DataSize MAX_WEIGHT = DataSize.ofMegabytes(5);
    /** « Annuler » est proposé 8 s ; marge pour le réseau et un message survolé, comme la carte (SPEC 021.1). */
    static final Duration UNDO_WINDOW = Duration.ofSeconds(13);

    private final MemberRepository members;
    private final MemberPhotoUndoRepository undos;
    private final PrivateDocuments documents;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    MemberPhotoService(
            MemberRepository members,
            MemberPhotoUndoRepository undos,
            PrivateDocuments documents,
            ApplicationEventPublisher events,
            Clock clock) {
        this.members = members;
        this.undos = undos;
        this.documents = documents;
        this.events = events;
        this.clock = clock;
    }

    /** État rendu à l'écran : la révision est à redonner pour annuler. */
    public record Status(boolean hasPhoto, int revision) {}

    /** Original et cadrage enregistré ({@code crop} nul : centré), pour reprendre le recadrage. */
    public record Framing(int width, int height, MemberPhoto.Crop crop, int revision) {}

    /** Nouvelle photo ; le cadrage est en pixels de l'image telle que le navigateur l'affiche (EXIF appliqué). */
    @Transactional
    public Status replace(UUID memberId, byte[] content, MemberPhoto.Crop crop, UUID author) {
        var member = editable(memberId);
        if (content.length > MAX_WEIGHT.toBytes()) {
            throw ApiError.fileTooLarge(MAX_WEIGHT);
        }
        var created = onRollbackDelete();
        // Contrôle par les octets, redressement EXIF, JPEG sans métadonnée (PrivateDocuments).
        var original = documents.store(FOLDER, content);
        created.add(original.key());
        if (!"image/jpeg".equals(original.contentType())) {
            throw notAPhoto();
        }
        var framed = framed(original.key(), crop, created);
        return change(member, new MemberPhoto(framed.key(), original.key(), framed.crop()), author);
    }

    /** Recadrage de la photo enregistrée, depuis son original. */
    @Transactional
    public Status reframe(UUID memberId, MemberPhoto.Crop crop, UUID author) {
        var member = editable(memberId);
        var source = member.photo().source();
        if (source == null) {
            throw noPhoto();
        }
        var framed = framed(source, crop, onRollbackDelete());
        return change(member, new MemberPhoto(framed.key(), source, framed.crop()), author);
    }

    @Transactional
    public Status remove(UUID memberId, UUID author) {
        var member = locked(memberId);
        if (member.photo().key() == null) {
            return status(member);
        }
        apply(member, MemberPhoto.NONE, author, true);
        log(author, "member.photo.removed", member, "Photo d'un membre retirée");
        return status(member);
    }

    /** « Annuler » : la photo d'avant revient, si rien n'a changé depuis et dans le délai. */
    @Transactional
    public Status undo(UUID memberId, int revision, UUID author) {
        var member = locked(memberId);
        var undo = undos.findById(memberId).orElse(null);
        if (undo == null
                || revision != member.getPhotoRevision()
                || undo.getRevision() != revision
                || !undo.getAuthor().equals(author)
                || clock.instant().isAfter(undo.getChangedAt().plus(UNDO_WINDOW))) {
            throw new ApiError(
                    HttpStatus.CONFLICT,
                    "Annulation impossible",
                    "Le délai est passé ou la photo a changé entre-temps.");
        }
        // Un « Ancien » ne reçoit plus de photo ; revenir aux initiales reste permis.
        if (member.getStatus() != MemberStatus.ACTIVE && undo.photo().key() != null) {
            throw MemberErrors.conflict("FORMER", "Ce membre est « Ancien » : sa photo ne se modifie plus.");
        }
        apply(member, undo.photo(), author, false);
        log(author, "member.photo.restored", member, "Changement de photo annulé");
        return status(member);
    }

    @Transactional(readOnly = true)
    public Optional<byte[]> read(UUID memberId) {
        return members.findById(memberId).map(Member::getPhotoKey).map(this::readBytes);
    }

    @Transactional(readOnly = true)
    public Optional<byte[]> original(UUID memberId) {
        return members.findById(memberId).map(m -> m.photo().source()).map(this::readBytes);
    }

    @Transactional(readOnly = true)
    public Framing framing(UUID memberId) {
        var member = members.findById(memberId).orElseThrow(() -> MemberErrors.notFound("Membre"));
        var photo = member.photo();
        if (photo.source() == null) {
            throw noPhoto();
        }
        var size = size(photo.source());
        return new Framing(size.width, size.height, photo.crop(), member.getPhotoRevision());
    }

    /** Efface les états précédents dont le délai est passé ; renvoie leur nombre. */
    @Transactional
    public int purgeExpired() {
        var expired = undos.expired(clock.instant().minus(UNDO_WINDOW));
        for (var memberId : expired) {
            members.lockForUpdate(memberId);
            var undo = undos.findById(memberId).orElse(null);
            if (undo == null || clock.instant().isBefore(undo.getChangedAt().plus(UNDO_WINDOW))) {
                continue;
            }
            var kept = members.findById(memberId).orElseThrow().photo().files().toList();
            var orphans = undo.photo().files().filter(k -> !kept.contains(k)).toList();
            undos.delete(undo);
            MemberService.afterCommit(() -> orphans.forEach(documents::deleteQuietly));
        }
        return expired.size();
    }

    private Member locked(UUID memberId) {
        members.lockForUpdate(memberId);
        return members.findById(memberId).orElseThrow(() -> MemberErrors.notFound("Membre"));
    }

    private Member editable(UUID memberId) {
        var member = locked(memberId);
        if (member.getStatus() != MemberStatus.ACTIVE) {
            throw MemberErrors.conflict("FORMER", "Ce membre est « Ancien » : sa photo ne se modifie plus.");
        }
        return member;
    }

    /** Liste des fichiers écrits par la demande, effacés si elle échoue. */
    private List<String> onRollbackDelete() {
        var created = new ArrayList<String>();
        MemberService.afterCommitOrRollback(() -> {}, () -> created.forEach(documents::deleteQuietly));
        return created;
    }

    private record Framed(String key, MemberPhoto.Crop crop) {}

    private Framed framed(String source, MemberPhoto.Crop crop, List<String> created) {
        // Un seul décodage à la fois : le tas n'en supporte pas deux.
        return documents.decoding(() -> {
            var image = read(source);
            var zone = crop == null ? centered(image.getWidth(), image.getHeight()) : crop;
            var stored = documents.store(FOLDER, crop(image, zone));
            created.add(stored.key());
            return new Framed(stored.key(), zone);
        });
    }

    private Status change(Member member, MemberPhoto next, UUID author) {
        apply(member, next, author, true);
        log(author, "member.photo.updated", member, "Photo d'un membre modifiée");
        return status(member);
    }

    /**
     * Pose l'état {@code next}. Avec {@code keep}, l'état remplacé reste annulable ; les fichiers que plus rien ne cite
     * sont effacés après validation.
     */
    private void apply(Member member, MemberPhoto next, UUID author, boolean keep) {
        var previous = member.photo();
        var undo = undos.findById(member.getId()).orElse(null);
        var orphans = new HashSet<String>(previous.files().toList());
        if (undo != null) {
            undo.photo().files().forEach(orphans::add);
        }
        member.changePhoto(next, clock.instant());
        next.files().forEach(orphans::remove);
        if (keep) {
            var row = undo != null ? undo : new MemberPhotoUndo(member.getId());
            row.keep(previous, member.getPhotoRevision(), author, clock.instant());
            undos.save(row);
            previous.files().forEach(orphans::remove);
        } else if (undo != null) {
            undos.delete(undo);
        }
        members.flush();
        MemberService.afterCommit(() -> orphans.forEach(documents::deleteQuietly));
    }

    private static Status status(Member member) {
        return new Status(member.getPhotoKey() != null, member.getPhotoRevision());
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
        return withReader(key, reader -> reader.read(0));
    }

    /** Dimensions lues dans l'en-tête, sans décoder l'image. */
    private Dimension size(String key) {
        return withReader(key, reader -> new Dimension(reader.getWidth(0), reader.getHeight(0)));
    }

    private interface Reading<T> {
        T from(ImageReader reader) throws IOException;
    }

    private <T> T withReader(String key, Reading<T> reading) {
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
                var result = reading.from(reader);
                if (result == null) {
                    throw notAPhoto();
                }
                return result;
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            throw notAPhoto();
        }
    }

    /** Plus grande zone 4:5 centrée dans l'image. */
    static MemberPhoto.Crop centered(int width, int height) {
        int w = Math.min(width, height * 4 / 5);
        int h = Math.min(height, Math.round(w * 5 / 4f));
        return new MemberPhoto.Crop((width - w) / 2, (height - h) / 2, w, h);
    }

    static byte[] crop(BufferedImage image, MemberPhoto.Crop zone) {
        if (zone.w() < MIN_CROP_WIDTH
                || Math.abs(zone.h() - Math.round(zone.w() * 5 / 4f)) > 1
                || zone.x() < 0
                || zone.y() < 0
                || (long) zone.x() + zone.w() > image.getWidth()
                || (long) zone.y() + zone.h() > image.getHeight()) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Recadrage invalide",
                    "Le cadre doit être au format 4:5, d'au moins 64 px de large, entièrement dans la photo.",
                    null,
                    List.of(new ApiError.FieldError("crop", "Recadrage invalide")));
        }
        try {
            var out = new ByteArrayOutputStream();
            Thumbnails.of(image)
                    .sourceRegion(zone.x(), zone.y(), zone.w(), zone.h())
                    .forceSize(WIDTH, HEIGHT)
                    .outputFormat("jpg")
                    .outputQuality(0.85)
                    .toOutputStream(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static ApiError noPhoto() {
        return new ApiError(HttpStatus.NOT_FOUND, "Photo introuvable", "Ce membre n'a pas de photo.");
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
