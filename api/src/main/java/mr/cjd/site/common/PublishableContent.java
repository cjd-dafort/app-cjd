package mr.cjd.site.common;

import jakarta.persistence.Column;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/**
 * Socle des contenus à version de travail et version publiée (spec technique §7.3). Il porte l'état, le numéro de
 * version (verrou optimiste) et la trace du dernier auteur ; le brouillon, lui, reste dans la sous-classe pour garder
 * son type (R-02). Les sous-classes décident quand l'état change.
 */
@MappedSuperclass
public abstract class PublishableContent {

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PublicationStatus status = PublicationStatus.DRAFT;

    @Version
    @Column(nullable = false)
    private int version;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @Column(name = "published_by")
    private UUID publishedBy;

    @Column(name = "published_at")
    private Instant publishedAt;

    public PublicationStatus getStatus() {
        return status;
    }

    public int getVersion() {
        return version;
    }

    public UUID getUpdatedBy() {
        return updatedBy;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public UUID getPublishedBy() {
        return publishedBy;
    }

    public Instant getPublishedAt() {
        return publishedAt;
    }

    /** Vrai si le contenu a déjà été publié au moins une fois. */
    public boolean isPublished() {
        return publishedAt != null;
    }

    protected void defineStatus(PublicationStatus status) {
        this.status = status;
    }

    protected void traceModification(UUID actor, Instant when) {
        this.updatedBy = actor;
        this.updatedAt = when;
    }

    protected void tracePublication(UUID actor, Instant when) {
        this.publishedBy = actor;
        this.publishedAt = when;
    }
}
