package mr.cjd.site.content.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.domain.Persistable;

/**
 * Une version d'une action (SPEC 006.2) : instantané complet du contenu à un instant, au format de la version de
 * travail ({@code action.draft}). Jamais modifiée après sa création ; supprimée avec l'action (cascade en base). Son
 * rôle (« version de travail », « en ligne », ancienne) n'est pas stocké : il se calcule à la lecture (data-model).
 */
@Entity
@Table(name = "action_revision")
public class ActionRevision implements Persistable<UUID> {

    private static final java.util.concurrent.atomic.AtomicLong LAST = new java.util.concurrent.atomic.AtomicLong();
    private static final java.security.SecureRandom RANDOM = new java.security.SecureRandom();

    /** UUID v7 attribué à la création : l'ordre des identifiants est l'ordre des versions (pagination par curseur). */
    @Id
    private UUID id;

    @Column(name = "action_id", nullable = false, updatable = false)
    private UUID actionId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false)
    private RevisionKind kind;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false, updatable = false)
    private ActionContent content;

    @Column(name = "restored_from_id", updatable = false)
    private UUID restoredFromId;

    @Column(name = "created_by", updatable = false)
    private UUID createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Transient
    private boolean fresh = true;

    protected ActionRevision() {}

    /**
     * Version d'une action à l'instant {@code when}. Une publication prend le contenu <b>publié</b> ; les autres
     * opérations prennent la version de travail.
     */
    public static ActionRevision of(Action action, RevisionKind kind, UUID actor, Instant when) {
        return of(action, kind, actor, when, null);
    }

    /** Comme {@link #of(Action, RevisionKind, UUID, Instant)}, avec la version d'origine d'une restauration. */
    public static ActionRevision of(Action action, RevisionKind kind, UUID actor, Instant when, UUID restoredFromId) {
        var revision = new ActionRevision();
        revision.id = newId(when);
        revision.actionId = action.getId();
        revision.kind = kind;
        revision.content = kind == RevisionKind.PUBLISHED ? action.contentPublished() : action.workingVersion();
        revision.restoredFromId = restoredFromId;
        revision.createdBy = actor;
        revision.createdAt = when;
        return revision;
    }

    /**
     * UUID version 7 (RFC 9562) strictement croissant dans la JVM : 48 bits d'horodatage en millisecondes, puis un
     * compteur de 12 bits pour deux versions créées dans la même milliseconde, puis de l'aléa.
     */
    static UUID newId(Instant now) {
        long millis = now.toEpochMilli();
        long stamp = LAST.updateAndGet(last -> {
            long lastMillis = last >>> 12;
            long counter = last & 0xFFFL;
            if (millis > lastMillis) {
                return millis << 12;
            }
            return counter == 0xFFFL ? (lastMillis + 1) << 12 : last + 1;
        });
        long high = ((stamp >>> 12) << 16) | 0x7000L | (stamp & 0xFFFL);
        long low = (RANDOM.nextLong() & 0x3FFFFFFFFFFFFFFFL) | 0x8000000000000000L;
        return new UUID(high, low);
    }

    @Override
    public UUID getId() {
        return id;
    }

    public UUID getActionId() {
        return actionId;
    }

    public RevisionKind getKind() {
        return kind;
    }

    public ActionContent getContent() {
        return content;
    }

    public UUID getRestoredFromId() {
        return restoredFromId;
    }

    public UUID getCreatedBy() {
        return createdBy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    @PostLoad
    @PostPersist
    void markStored() {
        fresh = false;
    }

    @Override
    public boolean isNew() {
        return fresh;
    }
}
