package mr.cjd.site.content.domain;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.AttributeOverrides;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.common.PublishableContent;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

/**
 * Une actualité (SPEC 010). Comme une action : les colonnes portent la version <b>publiée</b>, {@code draft} la version
 * de travail ({@code null} quand elle est identique à la version publiée). Une actualité jamais publiée (brouillon ou
 * programmée) n'a que sa version de travail. Le slug est figé après la première publication (research.md R4).
 */
@Entity
@Table(name = "news")
public class NewsItem extends PublishableContent {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false)
    private String slug;

    @Column(name = "cover_id")
    private UUID coverId;

    @Column(name = "display_date")
    private LocalDate displayDate;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "title_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "title_ar"))
    })
    private BilingualText title;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "summary_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "summary_ar"))
    })
    private BilingualText summary;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "body_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "body_ar"))
    })
    private BilingualText body;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private NewsContent draft;

    @Column(name = "scheduled_for")
    private Instant scheduledFor;

    @Column(name = "scheduled_by")
    private UUID scheduledBy;

    @Column(name = "first_published_at")
    private Instant firstPublishedAt;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected NewsItem() {}

    /** Nouvelle actualité, jamais publiée : la saisie devient sa version de travail. */
    public static NewsItem create(NewsContent content, String slug, UUID actor, Instant when) {
        var item = new NewsItem();
        item.slug = slug;
        item.createdBy = actor;
        item.createdAt = when;
        item.draft = content;
        item.defineStatus(PublicationStatus.DRAFT);
        item.traceModification(actor, when);
        return item;
    }

    public UUID getId() {
        return id;
    }

    public String getSlug() {
        return slug;
    }

    /** L'auteur de l'actualité, celui qui l'a créée (FR-001). */
    public UUID getCreatedBy() {
        return createdBy;
    }

    public Instant getScheduledFor() {
        return scheduledFor;
    }

    public UUID getScheduledBy() {
        return scheduledBy;
    }

    /** Vrai si le slug ne peut plus changer : l'actualité a déjà été publiée une fois (une adresse a pu être partagée). */
    public boolean slugLocked() {
        return firstPublishedAt != null;
    }

    /** Vrai si l'actualité est sur le site (publiée, avec ou sans modifications en attente). */
    public boolean isOnline() {
        var status = getStatus();
        return status == PublicationStatus.PUBLISHED || status == PublicationStatus.PUBLISHED_MODIFIED;
    }

    /** La version publiée, relue depuis les colonnes. */
    public NewsContent contentPublished() {
        return new NewsContent(coverId, displayDate, title, summary, body);
    }

    /** La version de travail effective : le brouillon s'il existe, sinon la version publiée. */
    public NewsContent workingVersion() {
        return draft != null ? draft : contentPublished();
    }

    public boolean hasDraft() {
        return draft != null;
    }

    /** Change le slug tant qu'il n'est pas figé. */
    public void renameSlug(String fresh) {
        if (slugLocked()) {
            throw new IllegalStateException("Le slug est figé après la première publication");
        }
        slug = fresh;
    }

    /**
     * Remplace la version de travail ; le site ne change pas. Une saisie redevenue identique à la version publiée
     * supprime le brouillon.
     *
     * @return vrai si le contenu a changé
     */
    public boolean saveDraft(NewsContent fresh, UUID actor, Instant when) {
        if (fresh.equals(workingVersion())) {
            return false;
        }
        if (isOnline() && fresh.equals(contentPublished())) {
            draft = null;
            defineStatus(PublicationStatus.PUBLISHED);
        } else {
            draft = fresh;
            if (isOnline()) {
                defineStatus(PublicationStatus.PUBLISHED_MODIFIED);
            }
        }
        traceModification(actor, when);
        return true;
    }

    /**
     * Copie la version de travail dans la version publiée (publication immédiate, publication des modifications ou
     * publication programmée).
     *
     * @throws IllegalStateException s'il n'y a rien à publier
     */
    public void publish(UUID actor, Instant when) {
        if (draft == null) {
            throw new IllegalStateException("Aucune modification à publier");
        }
        coverId = draft.coverId();
        displayDate = draft.displayDate();
        title = draft.title();
        summary = draft.summary();
        body = draft.body();
        draft = null;
        scheduledFor = null;
        scheduledBy = null;
        if (firstPublishedAt == null) {
            firstPublishedAt = when;
        }
        defineStatus(PublicationStatus.PUBLISHED);
        tracePublication(actor, when);
        traceModification(actor, when);
    }

    /** Programme la publication de la version de travail d'une actualité qui n'est pas en ligne. */
    public void schedule(Instant at, UUID actor, Instant when) {
        if (isOnline()) {
            throw new IllegalStateException("L'actualité est déjà en ligne");
        }
        scheduledFor = at;
        scheduledBy = actor;
        defineStatus(PublicationStatus.SCHEDULED);
        traceModification(actor, when);
    }

    /** Annule la programmation : l'actualité redevient un brouillon. */
    public void unschedule(UUID actor, Instant when) {
        if (getStatus() != PublicationStatus.SCHEDULED) {
            throw new IllegalStateException("L'actualité n'est pas programmée");
        }
        scheduledFor = null;
        scheduledBy = null;
        defineStatus(PublicationStatus.DRAFT);
        traceModification(actor, when);
    }

    /** Abandonne les modifications non publiées : la version de travail redevient la version publiée. */
    public void discardDraft(UUID actor, Instant when) {
        if (getStatus() != PublicationStatus.PUBLISHED_MODIFIED) {
            throw new IllegalStateException("Aucune modification en attente");
        }
        draft = null;
        defineStatus(PublicationStatus.PUBLISHED);
        traceModification(actor, when);
    }

    /**
     * Retire l'actualité du site : la version de travail est conservée, les colonnes publiées sont vidées et
     * l'actualité redevient un brouillon. Le slug reste figé.
     */
    public void unpublish(UUID actor, Instant when) {
        if (!isOnline()) {
            throw new IllegalStateException("L'actualité n'est pas publiée");
        }
        draft = workingVersion();
        coverId = null;
        displayDate = null;
        title = BilingualText.EMPTY;
        summary = BilingualText.EMPTY;
        body = BilingualText.EMPTY;
        defineStatus(PublicationStatus.DRAFT);
        tracePublication(null, null);
        traceModification(actor, when);
    }
}
