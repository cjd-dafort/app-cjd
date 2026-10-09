package mr.cjd.site.contenus.domaine;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.AttributeOverrides;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.commun.ContenuPubliable;
import mr.cjd.site.commun.StatutPublication;
import mr.cjd.site.commun.TexteBilingue;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * L'accroche de la page d'accueil : une seule pour tout le site (ligne {@code id = 1}). Les colonnes portent la version
 * <b>publiée</b> ; {@code brouillon} porte la version de travail et reste {@code null} tant qu'elle est identique à la
 * version publiée (data-model.md, R-01). Les règles de transition vivent ici, pas dans le contrôleur.
 */
@Entity
@Table(name = "accroche")
public class Accroche extends ContenuPubliable {

    @Id
    private Short id = 1;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "titre_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "titre_ar"))
    })
    private TexteBilingue titre;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "mot_valeur_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "mot_valeur_ar"))
    })
    private TexteBilingue motValeur;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "intro_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "intro_ar"))
    })
    private TexteBilingue intro;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "bouton1_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "bouton1_ar"))
    })
    private TexteBilingue bouton1;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fr", column = @Column(name = "bouton2_fr")),
        @AttributeOverride(name = "ar", column = @Column(name = "bouton2_ar"))
    })
    private TexteBilingue bouton2;

    @Column(name = "photo_id")
    private UUID photoId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private ContenuAccroche brouillon;

    protected Accroche() {}

    /** Accroche vide, jamais publiée (utilisée par les tests unitaires ; la ligne réelle vient de la migration). */
    public static Accroche vide() {
        return new Accroche();
    }

    /** La version publiée, relue depuis les colonnes (champs vides si rien n'a été publié). */
    public ContenuAccroche contenuPublie() {
        return new ContenuAccroche(titre, motValeur, intro, bouton1, bouton2, photoId);
    }

    /** La version de travail effective : le brouillon s'il existe, sinon la version publiée. */
    public ContenuAccroche versionDeTravail() {
        return brouillon != null ? brouillon : contenuPublie();
    }

    /** Vrai si une version de travail est en attente de publication. */
    public boolean aUnBrouillon() {
        return brouillon != null;
    }

    /**
     * Remplace la version de travail. Sans changement par rapport à la version de travail actuelle, rien ne bouge (ni
     * version, ni auteur) ; une saisie qui redevient identique à la version publiée supprime le brouillon.
     *
     * @return vrai si le contenu a changé
     */
    public boolean enregistrerBrouillon(ContenuAccroche nouveau, UUID acteur, Instant quand) {
        if (nouveau.equals(versionDeTravail())) {
            return false;
        }
        if (estPublie() && nouveau.equals(contenuPublie())) {
            brouillon = null;
            definirStatut(StatutPublication.PUBLIE);
        } else if (!estPublie() && nouveau.vide()) {
            brouillon = null;
            definirStatut(StatutPublication.BROUILLON);
        } else {
            brouillon = nouveau;
            definirStatut(estPublie() ? StatutPublication.PUBLIE_MODIFIE : StatutPublication.BROUILLON);
        }
        tracerModification(acteur, quand);
        return true;
    }

    /**
     * Copie la version de travail dans la version publiée.
     *
     * @throws IllegalStateException s'il n'y a aucune modification à publier
     */
    public void publier(UUID acteur, Instant quand) {
        if (brouillon == null) {
            throw new IllegalStateException("Aucune modification à publier");
        }
        titre = brouillon.titre();
        motValeur = brouillon.motValeur();
        intro = brouillon.intro();
        bouton1 = brouillon.bouton1();
        bouton2 = brouillon.bouton2();
        photoId = brouillon.photoId();
        brouillon = null;
        definirStatut(StatutPublication.PUBLIE);
        tracerPublication(acteur, quand);
    }
}
