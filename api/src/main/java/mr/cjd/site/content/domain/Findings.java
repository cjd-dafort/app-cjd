package mr.cjd.site.content.domain;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.AttributeOverrides;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.common.PublishableContent;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Le constat et ses résultats : une seule section pour tout le site (ligne {@code id = 1}). Les colonnes portent la
 * version <b>publiée</b> ; {@code draft} porte la version de travail et reste {@code null} tant qu'elle est identique à
 * la version publiée (data-model.md). Même cycle que l'accroche ({@link Hero}).
 */
@Entity
@Table(name = "findings")
public class Findings extends PublishableContent {

    @Id
    private Short id = 1;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "title_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "title_ar"))
    })
    private BilingualText title;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "explanation_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "explanation_ar"))
    })
    private BilingualText explanation;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "key_figures", columnDefinition = "jsonb", nullable = false)
    private List<KeyFigure> keyFigures = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "exam_results", columnDefinition = "jsonb", nullable = false)
    private List<ExamResult> examResults = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private FindingsContent draft;

    protected Findings() {}

    /** Constat vide, jamais publié (tests unitaires ; la ligne réelle vient de la migration). */
    public static Findings empty() {
        return new Findings();
    }

    /** La version publiée, relue depuis les colonnes (vide si rien n'a été publié). */
    public FindingsContent contentPublished() {
        return new FindingsContent(title, explanation, keyFigures, examResults);
    }

    /** La version de travail effective : le brouillon s'il existe, sinon la version publiée. */
    public FindingsContent workingVersion() {
        return draft != null ? draft : contentPublished();
    }

    /** Vrai si une version de travail est en attente de publication. */
    public boolean hasDraft() {
        return draft != null;
    }

    /**
     * Remplace la version de travail. Sans changement, rien ne bouge (ni version, ni auteur) ; une saisie qui redevient
     * identique à la version publiée supprime le brouillon.
     *
     * @return vrai si le contenu a changé
     */
    public boolean saveDraft(FindingsContent fresh, UUID actor, Instant when) {
        if (fresh.equals(workingVersion())) {
            return false;
        }
        if (isPublished() && fresh.equals(contentPublished())) {
            draft = null;
            defineStatus(PublicationStatus.PUBLISHED);
        } else if (!isPublished() && fresh.empty()) {
            draft = null;
            defineStatus(PublicationStatus.DRAFT);
        } else {
            draft = fresh;
            defineStatus(isPublished() ? PublicationStatus.PUBLISHED_MODIFIED : PublicationStatus.DRAFT);
        }
        traceModification(actor, when);
        return true;
    }

    /**
     * Copie la version de travail dans la version publiée.
     *
     * @throws IllegalStateException s'il n'y a aucune modification à publier
     */
    public void publish(UUID actor, Instant when) {
        if (draft == null) {
            throw new IllegalStateException("Aucune modification à publier");
        }
        title = draft.title();
        explanation = draft.explanation();
        keyFigures = new ArrayList<>(draft.keyFigures());
        examResults = new ArrayList<>(draft.examResults());
        draft = null;
        defineStatus(PublicationStatus.PUBLISHED);
        tracePublication(actor, when);
    }
}
