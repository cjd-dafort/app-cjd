package mr.cjd.site.content.domain;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.AttributeOverrides;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.common.PublishableContent;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * L'accroche de la page d'accueil : une seule pour tout le site (ligne {@code id = 1}). Les colonnes portent la version
 * <b>publiée</b> ; {@code draft} porte la version de travail et reste {@code null} tant qu'elle est identique à la
 * version publiée (data-model.md, R-01). Les règles de transition vivent ici, pas dans le contrôleur.
 */
@Entity
@Table(name = "hero")
public class Hero extends PublishableContent {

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
        @AttributeOverride(name = "fr", column = @Column(name = "highlighted_word_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "highlighted_word_ar"))
    })
    private BilingualText highlightedWord;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "intro_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "intro_ar"))
    })
    private BilingualText intro;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "button1_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "button1_ar"))
    })
    private BilingualText button1;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "button2_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "button2_ar"))
    })
    private BilingualText button2;

    @Column(name = "photo_id")
    private UUID photoId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private HeroContent draft;

    protected Hero() {}

    /** Accroche vide, jamais publiée (utilisée par les tests unitaires ; la ligne réelle vient de la migration). */
    public static Hero empty() {
        return new Hero();
    }

    /** La version publiée, relue depuis les colonnes (champs vides si rien n'a été publié). */
    public HeroContent contentPublished() {
        return new HeroContent(title, highlightedWord, intro, button1, button2, photoId);
    }

    /** La version de travail effective : le brouillon s'il existe, sinon la version publiée. */
    public HeroContent workingVersion() {
        return draft != null ? draft : contentPublished();
    }

    /** Vrai si une version de travail est en attente de publication. */
    public boolean hasDraft() {
        return draft != null;
    }

    /**
     * Remplace la version de travail. Sans changement par rapport à la version de travail actuelle, rien ne bouge (ni
     * version, ni auteur) ; une saisie qui redevient identique à la version publiée supprime le brouillon.
     *
     * @return vrai si le contenu a changé
     */
    public boolean saveDraft(HeroContent fresh, UUID actor, Instant when) {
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
        highlightedWord = draft.highlightedWord();
        intro = draft.intro();
        button1 = draft.button1();
        button2 = draft.button2();
        photoId = draft.photoId();
        draft = null;
        defineStatus(PublicationStatus.PUBLISHED);
        tracePublication(actor, when);
    }
}
