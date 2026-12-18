package mr.cjd.site.media.domain;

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

    @Column(name = "original_name", nullable = false)
    private String originalName;

    @Column(name = "type_mime", nullable = false)
    private String typeMime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Slot slot;

    @Column(nullable = false)
    private int width;

    @Column(nullable = false)
    private int height;

    @Column(nullable = false)
    private int weight;

    @Column(name = "original_key")
    private String originalKey;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Crop crop;

    /** Cadrage « mise en avant » (16:9) d'une photo d'action ; {@code null} : centré par défaut (SPEC 003.1). */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "featured_crop", columnDefinition = "jsonb")
    private Crop featuredCrop;

    @Column(nullable = false)
    private int revision;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<MediaVariant> variants;

    /** Versions publiques du cadrage « mise en avant » ; vide hors photo d'action (SPEC 003.1). */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "featured_variants", nullable = false, columnDefinition = "jsonb")
    private List<MediaVariant> featuredVariants = List.of();

    @Column(name = "alt_fr")
    private String altFr;

    @Column(name = "alt_ar")
    private String altAr;

    @Column(name = "unused_since")
    private Instant unusedSince;

    @Column(name = "uploaded_by", nullable = false)
    private UUID uploadedBy;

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
    public static Media create(
            String originalName,
            String typeMime,
            Slot slot,
            int width,
            int height,
            int weight,
            String originalKey,
            List<MediaVariant> variants,
            UUID author,
            Instant now) {
        var media = new Media();
        media.originalName = originalName;
        media.typeMime = typeMime;
        media.slot = slot;
        media.width = width;
        media.height = height;
        media.weight = weight;
        media.originalKey = originalKey;
        media.revision = 1;
        media.variants = List.copyOf(variants);
        media.uploadedBy = author;
        media.createdAt = now;
        media.updatedAt = now;
        media.updatedBy = author;
        return media;
    }

    /** Renseigne l'original et les versions une fois les fichiers écrits (l'identifiant n'existe qu'après l'insertion). */
    public void attachFiles(
            String originalKeyWritten, List<MediaVariant> variantsWritten, List<MediaVariant> featuredWritten) {
        this.originalKey = originalKeyWritten;
        this.variants = List.copyOf(variantsWritten);
        this.featuredVariants = List.copyOf(featuredWritten);
    }

    /**
     * Applique les cadrages (chacun {@code null} = centré par défaut) et leurs nouvelles versions, sous la révision
     * suivante : les deux jeux de versions changent toujours ensemble (SPEC 003.1, R-03).
     */
    public void crop(
            Crop zone,
            Crop featuredZone,
            List<MediaVariant> newVariants,
            List<MediaVariant> newFeaturedVariants,
            UUID author,
            Instant now) {
        this.crop = zone;
        this.featuredCrop = featuredZone;
        this.revision++;
        this.variants = List.copyOf(newVariants);
        this.featuredVariants = List.copyOf(newFeaturedVariants);
        touch(author, now);
    }

    /** Remplace les descriptions ; une chaîne vide ou d'espaces devient {@code null}. */
    public void describe(String descriptionFr, String descriptionAr, UUID author, Instant now) {
        this.altFr = clean(descriptionFr);
        this.altAr = clean(descriptionAr);
        touch(author, now);
    }

    /** Commence (une seule fois) le délai de grâce avant suppression automatique (FR-016). */
    public void markUnused(Instant now) {
        if (unusedSince == null) {
            unusedSince = now;
        }
    }

    /** Annule le délai : un contenu utilise de nouveau ce média. */
    public void markUsed() {
        unusedSince = null;
    }

    private void touch(UUID author, Instant now) {
        this.updatedBy = author;
        this.updatedAt = now;
    }

    private static String clean(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        return text.strip();
    }

    public UUID getId() {
        return id;
    }

    public String getOriginalName() {
        return originalName;
    }

    public String getTypeMime() {
        return typeMime;
    }

    public Slot getSlot() {
        return slot;
    }

    public int getWidth() {
        return width;
    }

    public int getHeight() {
        return height;
    }

    public int getWeight() {
        return weight;
    }

    /** Clé de l'original privé ; {@code null} pour un SVG. */
    public String getOriginalKey() {
        return originalKey;
    }

    /** Zone choisie, ou {@code null} : recadrage centré par défaut. */
    public Crop getCrop() {
        return crop;
    }

    /** Cadrage « mise en avant », ou {@code null} : 16:9 centré par défaut. */
    public Crop getFeaturedCrop() {
        return featuredCrop;
    }

    public List<MediaVariant> getFeaturedVariants() {
        return featuredVariants == null ? List.of() : featuredVariants;
    }

    /** Clés de toutes les versions publiques (principales et « mise en avant ») : suppression et nettoyage. */
    public List<String> allVariantKeys() {
        var keys = new java.util.ArrayList<String>();
        variants.forEach(v -> keys.add(v.key()));
        getFeaturedVariants().forEach(v -> keys.add(v.key()));
        return keys;
    }

    public int getRevision() {
        return revision;
    }

    public List<MediaVariant> getVariants() {
        return variants;
    }

    public String getAltFr() {
        return altFr;
    }

    public String getAltAr() {
        return altAr;
    }

    public Instant getUnusedSince() {
        return unusedSince;
    }

    public UUID getUploadedBy() {
        return uploadedBy;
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

    public boolean isSvg() {
        return "image/svg+xml".equals(typeMime);
    }
}
