package mr.cjd.site.content.domain;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.AttributeOverrides;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.common.PublishableContent;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

/**
 * Une action du club (SPEC 006). Les colonnes portent la version <b>publiée</b> ; {@code draft} porte la version de
 * travail et reste {@code null} tant qu'elle est identique à la version publiée, comme pour l'accroche. L'ordre dans
 * l'année ({@code position}) est un réglage de liste appliqué directement, hors brouillon (R-05).
 */
@Entity
@Table(name = "action")
public class Action extends PublishableContent {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "photo_id")
    private UUID photoId;

    @Column(name = "action_date")
    private LocalDate date;

    @Column(name = "school_year")
    private Integer schoolYear;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "place_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "place_ar"))
    })
    private BilingualText place;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "title_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "title_ar"))
    })
    private BilingualText title;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "description_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "description_ar"))
    })
    private BilingualText description;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "short_note_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "short_note_ar"))
    })
    private BilingualText shortNote;

    @Column(nullable = false)
    private boolean featured;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "action_result", joinColumns = @JoinColumn(name = "action_id"))
    @OrderColumn(name = "position")
    private List<ActionResult> results = new ArrayList<>();

    @Column(nullable = false)
    private int position;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private ActionContent draft;

    @Column(name = "draft_school_year", nullable = false)
    private int draftSchoolYear;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Action() {}

    /** Nouvelle action, jamais publiée : la saisie devient sa version de travail. */
    public static Action create(ActionContent content, UUID actor, Instant when) {
        var action = new Action();
        action.createdBy = actor;
        action.createdAt = when;
        action.draft = content;
        action.draftSchoolYear = content.schoolYear();
        action.defineStatus(PublicationStatus.DRAFT);
        action.traceModification(actor, when);
        return action;
    }

    public UUID getId() {
        return id;
    }

    public int getPosition() {
        return position;
    }

    public UUID getCreatedBy() {
        return createdBy;
    }

    /** Vrai si l'action est en ligne (publiée, avec ou sans modifications en attente). */
    public boolean isOnline() {
        return getStatus() != PublicationStatus.DRAFT;
    }

    /** La version publiée, relue depuis les colonnes. */
    public ActionContent contentPublished() {
        return new ActionContent(
                photoId, date, schoolYear, place, title, description, shortNote, featured, List.copyOf(results));
    }

    /** La version de travail effective : le brouillon s'il existe, sinon la version publiée. */
    public ActionContent workingVersion() {
        return draft != null ? draft : contentPublished();
    }

    public boolean hasDraft() {
        return draft != null;
    }

    /** Année où l'action est rangée dans la liste et sur le site : l'année publiée si elle est en ligne. */
    public int groupYear() {
        return isOnline() ? schoolYear : draftSchoolYear;
    }

    /**
     * Remplace la version de travail. Sans changement, rien ne bouge (ni version, ni auteur) ; une saisie redevenue
     * identique à la version publiée supprime le brouillon.
     *
     * @return vrai si le contenu a changé
     */
    public boolean saveDraft(ActionContent fresh, UUID actor, Instant when) {
        if (fresh.equals(workingVersion())) {
            return false;
        }
        if (isOnline() && fresh.equals(contentPublished())) {
            draft = null;
            defineStatus(PublicationStatus.PUBLISHED);
        } else {
            draft = fresh;
            defineStatus(isOnline() ? PublicationStatus.PUBLISHED_MODIFIED : PublicationStatus.DRAFT);
        }
        draftSchoolYear = workingVersion().schoolYear();
        traceModification(actor, when);
        return true;
    }

    /**
     * Copie la version de travail dans la version publiée. Une action qui arrive dans une année (première publication
     * ou changement d'année) prend la position {@code nextPosition}, en fin de liste.
     *
     * @throws IllegalStateException s'il n'y a aucune modification à publier
     */
    public void publish(UUID actor, Instant when, int nextPosition) {
        if (draft == null) {
            throw new IllegalStateException("Aucune modification à publier");
        }
        boolean arrives = !isOnline() || !draft.schoolYear().equals(schoolYear);
        photoId = draft.photoId();
        date = draft.date();
        schoolYear = draft.schoolYear();
        place = draft.place();
        title = draft.title();
        description = draft.description();
        shortNote = draft.shortNote();
        featured = draft.featured();
        results.clear();
        results.addAll(draft.results());
        if (arrives) {
            position = nextPosition;
        }
        draft = null;
        draftSchoolYear = schoolYear;
        defineStatus(PublicationStatus.PUBLISHED);
        tracePublication(actor, when);
        traceModification(actor, when);
    }

    /**
     * Retire l'action du site : la version de travail (brouillon, ou à défaut la version publiée) est conservée, les
     * colonnes publiées sont vidées et l'action redevient un brouillon (FR-013).
     */
    public void unpublish(UUID actor, Instant when) {
        if (!isOnline()) {
            throw new IllegalStateException("L'action n'est pas publiée");
        }
        draft = workingVersion();
        draftSchoolYear = draft.schoolYear();
        photoId = null;
        date = null;
        schoolYear = null;
        place = null;
        title = null;
        description = null;
        shortNote = null;
        featured = false;
        results.clear();
        defineStatus(PublicationStatus.DRAFT);
        tracePublication(null, null);
        traceModification(actor, when);
    }

    /**
     * Règle la mise en avant sans passer par la publication (SPEC 006.3, R-05). En ligne : la version publiée et le
     * brouillon éventuel changent ensemble. Brouillon : la version de travail seule, effective à la publication.
     *
     * @return vrai si le réglage a changé
     */
    public boolean defineFeatured(boolean value, UUID actor, Instant when) {
        boolean same = workingVersion().featured() == value && (!isOnline() || featured == value);
        if (same) {
            return false;
        }
        if (isOnline()) {
            featured = value;
        }
        if (draft != null) {
            draft = draft.withFeatured(value);
            if (isOnline() && draft.equals(contentPublished())) {
                draft = null;
                defineStatus(PublicationStatus.PUBLISHED);
            }
        }
        traceModification(actor, when);
        return true;
    }

    /** Retire la mise en avant de la version à publier : la nouvelle année en a déjà une (SPEC 006.3, R-06). */
    void keepFeaturedOutOfNewYear() {
        draft = draft.withFeatured(false);
    }

    /** Retire la mise en avant publiée, parce qu'une autre action de la même année vient d'être mise en avant. */
    public void unfeature() {
        featured = false;
        if (draft != null && draft.featured()) {
            draft = draft.withFeatured(false);
            if (draft.equals(contentPublished())) {
                draft = null;
                defineStatus(PublicationStatus.PUBLISHED);
            }
        }
    }
}
