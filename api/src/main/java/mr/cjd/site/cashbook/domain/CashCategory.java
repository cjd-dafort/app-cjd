package mr.cjd.site.cashbook.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/** Catégorie de recettes ou de dépenses (FR-009), nommée en français et en arabe pour les bilans (SPEC 015). */
@Entity
@Table(name = "cash_category")
public class CashCategory {

    /** Code de la catégorie « Cotisation », réservée aux paiements des membres (SPEC 014). */
    public static final String DUE = "DUE";

    /** Catégories des écarts de caisse (SPEC 013.3) : argent manquant (dépense) ou en trop (recette). */
    public static final String COUNT_SHORTAGE = "COUNT_SHORTAGE";

    public static final String COUNT_SURPLUS = "COUNT_SURPLUS";

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "name_fr", nullable = false)
    private String nameFr;

    @Column(name = "name_ar", nullable = false)
    private String nameAr;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false)
    private CategoryDirection direction;

    @Column(name = "system_code", updatable = false)
    private String systemCode;

    @Column(nullable = false)
    private boolean active;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @Version
    private int version;

    protected CashCategory() {}

    public CashCategory(String nameFr, String nameAr, CategoryDirection direction, UUID author, Instant now) {
        this.nameFr = nameFr;
        this.nameAr = nameAr;
        this.direction = direction;
        this.active = true;
        this.createdAt = now;
        this.updatedBy = author;
        this.updatedAt = now;
    }

    public void rename(String nameFr, String nameAr, UUID author, Instant now) {
        if (nameFr != null) {
            this.nameFr = nameFr;
        }
        if (nameAr != null) {
            this.nameAr = nameAr;
        }
        this.updatedBy = author;
        this.updatedAt = now;
    }

    public void activate(boolean active, UUID author, Instant now) {
        this.active = active;
        this.updatedBy = author;
        this.updatedAt = now;
    }

    /** Proposée à la saisie : active et pas réservée à un autre module. */
    public boolean selectable() {
        return active && systemCode == null;
    }

    public UUID getId() {
        return id;
    }

    public String getNameFr() {
        return nameFr;
    }

    public String getNameAr() {
        return nameAr;
    }

    public CategoryDirection getDirection() {
        return direction;
    }

    public String getSystemCode() {
        return systemCode;
    }

    public boolean isActive() {
        return active;
    }
}
