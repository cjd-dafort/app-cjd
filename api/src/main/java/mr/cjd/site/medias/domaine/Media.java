package mr.cjd.site.medias.domaine;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

/**
 * Un fichier image téléversé (photo ou logo) : son original conservé en privé, sa zone recadrée et ses versions
 * publiques (data-model.md). L'entité n'est jamais exposée par un contrôleur.
 */
@Entity
@Table(name = "media")
public class Media {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "nom_origine", nullable = false)
    private String nomOrigine;

    @Column(name = "type_mime", nullable = false)
    private String typeMime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Emplacement emplacement;

    @Column(nullable = false)
    private int largeur;

    @Column(nullable = false)
    private int hauteur;

    @Column(nullable = false)
    private int poids;

    @Column(name = "cle_original")
    private String cleOriginal;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Recadrage recadrage;

    @Column(nullable = false)
    private int revision;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<VarianteMedia> variantes;

    @Column(name = "alt_fr")
    private String altFr;

    @Column(name = "alt_ar")
    private String altAr;

    @Column(name = "inutilise_depuis")
    private Instant inutiliseDepuis;

    @Column(name = "televerse_par", nullable = false)
    private UUID televersePar;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "updated_by", nullable = false)
    private UUID updatedBy;

    @Version
    private int version;

    protected Media() {}

    /** Nouveau média : révision 1, recadrage par défaut (centré), descriptions vides. */
    public static Media creer(
            String nomOrigine,
            String typeMime,
            Emplacement emplacement,
            int largeur,
            int hauteur,
            int poids,
            String cleOriginal,
            List<VarianteMedia> variantes,
            UUID auteur,
            Instant maintenant) {
        var media = new Media();
        media.nomOrigine = nomOrigine;
        media.typeMime = typeMime;
        media.emplacement = emplacement;
        media.largeur = largeur;
        media.hauteur = hauteur;
        media.poids = poids;
        media.cleOriginal = cleOriginal;
        media.revision = 1;
        media.variantes = List.copyOf(variantes);
        media.televersePar = auteur;
        media.createdAt = maintenant;
        media.updatedAt = maintenant;
        media.updatedBy = auteur;
        return media;
    }

    /** Renseigne l'original et les versions une fois les fichiers écrits (l'identifiant n'existe qu'après l'insertion). */
    public void attacherFichiers(String cleOriginalEcrite, List<VarianteMedia> variantesEcrites) {
        this.cleOriginal = cleOriginalEcrite;
        this.variantes = List.copyOf(variantesEcrites);
    }

    /** Applique un nouveau recadrage (ou le recadrage par défaut si {@code null}) et ses nouvelles versions. */
    public void recadrer(Recadrage zone, List<VarianteMedia> nouvellesVariantes, UUID auteur, Instant maintenant) {
        this.recadrage = zone;
        this.revision++;
        this.variantes = List.copyOf(nouvellesVariantes);
        toucher(auteur, maintenant);
    }

    /** Remplace les descriptions ; une chaîne vide ou d'espaces devient {@code null}. */
    public void decrire(String descriptionFr, String descriptionAr, UUID auteur, Instant maintenant) {
        this.altFr = nettoyer(descriptionFr);
        this.altAr = nettoyer(descriptionAr);
        toucher(auteur, maintenant);
    }

    /** Commence (une seule fois) le délai de grâce avant suppression automatique (FR-016). */
    public void marquerInutilise(Instant maintenant) {
        if (inutiliseDepuis == null) {
            inutiliseDepuis = maintenant;
        }
    }

    /** Annule le délai : un contenu utilise de nouveau ce média. */
    public void marquerUtilise() {
        inutiliseDepuis = null;
    }

    private void toucher(UUID auteur, Instant maintenant) {
        this.updatedBy = auteur;
        this.updatedAt = maintenant;
    }

    private static String nettoyer(String texte) {
        if (texte == null || texte.isBlank()) {
            return null;
        }
        return texte.strip();
    }

    public UUID getId() {
        return id;
    }

    public String getNomOrigine() {
        return nomOrigine;
    }

    public String getTypeMime() {
        return typeMime;
    }

    public Emplacement getEmplacement() {
        return emplacement;
    }

    public int getLargeur() {
        return largeur;
    }

    public int getHauteur() {
        return hauteur;
    }

    public int getPoids() {
        return poids;
    }

    /** Clé de l'original privé ; {@code null} pour un SVG. */
    public String getCleOriginal() {
        return cleOriginal;
    }

    /** Zone choisie, ou {@code null} : recadrage centré par défaut. */
    public Recadrage getRecadrage() {
        return recadrage;
    }

    public int getRevision() {
        return revision;
    }

    public List<VarianteMedia> getVariantes() {
        return variantes;
    }

    public String getAltFr() {
        return altFr;
    }

    public String getAltAr() {
        return altAr;
    }

    public Instant getInutiliseDepuis() {
        return inutiliseDepuis;
    }

    public UUID getTeleversePar() {
        return televersePar;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public UUID getUpdatedBy() {
        return updatedBy;
    }

    public int getVersion() {
        return version;
    }

    public boolean estSvg() {
        return "image/svg+xml".equals(typeMime);
    }
}
