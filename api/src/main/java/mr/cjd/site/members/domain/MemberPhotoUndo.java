package mr.cjd.site.members.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Photo d'avant le dernier changement, gardée le temps d'« Annuler » puis effacée (SPEC 021.2, FR-005). */
@Entity
@Table(name = "member_photo_undo")
public class MemberPhotoUndo {

    @Id
    @Column(name = "member_id")
    private UUID memberId;

    @Column(name = "photo_key")
    private String photoKey;

    @Column(name = "original_key")
    private String originalKey;

    @Column(name = "crop_x")
    private Integer cropX;

    @Column(name = "crop_y")
    private Integer cropY;

    @Column(name = "crop_w")
    private Integer cropW;

    @Column(name = "crop_h")
    private Integer cropH;

    @Column(nullable = false)
    private int revision;

    @Column(nullable = false)
    private UUID author;

    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;

    protected MemberPhotoUndo() {}

    MemberPhotoUndo(UUID memberId) {
        this.memberId = memberId;
    }

    void keep(MemberPhoto previous, int revision, UUID author, Instant now) {
        this.photoKey = previous.key();
        this.originalKey = previous.originalKey();
        var crop = previous.crop();
        this.cropX = crop == null ? null : crop.x();
        this.cropY = crop == null ? null : crop.y();
        this.cropW = crop == null ? null : crop.w();
        this.cropH = crop == null ? null : crop.h();
        this.revision = revision;
        this.author = author;
        this.changedAt = now;
    }

    MemberPhoto photo() {
        return new MemberPhoto(
                photoKey, originalKey, cropW == null ? null : new MemberPhoto.Crop(cropX, cropY, cropW, cropH));
    }

    public UUID getMemberId() {
        return memberId;
    }

    int getRevision() {
        return revision;
    }

    UUID getAuthor() {
        return author;
    }

    Instant getChangedAt() {
        return changedAt;
    }
}
