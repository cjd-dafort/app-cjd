package mr.cjd.site.team.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/** Un des quatre publics de « Devenir partenaire » : ligne fixe, jamais créée ni supprimée (SPEC 007, FR-005). */
@Entity
@Table(name = "audience")
public class Audience {

    @Id
    @Column(name = "key")
    private String key;

    @Column(nullable = false)
    private int position;

    @Column(name = "title_fr")
    private String titleFr;

    @Column(name = "title_ar")
    private String titleAr;

    @Column(name = "text_fr")
    private String textFr;

    @Column(name = "text_ar")
    private String textAr;

    @Version
    @Column(nullable = false)
    private int version;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected Audience() {}

    public void edit(String titleFr, String titleAr, String textFr, String textAr, UUID actor, Instant when) {
        this.titleFr = titleFr;
        this.titleAr = titleAr;
        this.textFr = textFr;
        this.textAr = textAr;
        this.updatedBy = actor;
        this.updatedAt = when;
    }

    /** Réglage de liste : l’auteur et la date de modification ne changent pas. */
    public void moveTo(int position) {
        this.position = position;
    }

    /** Les champs arabes vides alors que l'équivalent français est rempli. */
    public int missingArabicFields() {
        int missing = 0;
        if (titleFr != null && titleAr == null) {
            missing++;
        }
        if (textFr != null && textAr == null) {
            missing++;
        }
        return missing;
    }

    public String getKey() {
        return key;
    }

    public int getPosition() {
        return position;
    }

    public String getTitleFr() {
        return titleFr;
    }

    public String getTitleAr() {
        return titleAr;
    }

    public String getTextFr() {
        return textFr;
    }

    public String getTextAr() {
        return textAr;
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
}
