package mr.cjd.site.team.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/** Un partenaire dont le logo apparaît dans « Ils nous accompagnent » (SPEC 007). Publié dès l'enregistrement. */
@Entity
@Table(name = "partner")
public class Partner {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Column(name = "logo_id", nullable = false)
    private UUID logoId;

    private String link;

    @Column(nullable = false)
    private boolean visible = true;

    @Column(nullable = false)
    private int position;

    @Version
    @Column(nullable = false)
    private int version;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected Partner() {}

    public static Partner create(
            String name, UUID logoId, String link, boolean visible, int position, UUID actor, Instant when) {
        var partner = new Partner();
        partner.name = name;
        partner.logoId = logoId;
        partner.link = link;
        partner.visible = visible;
        partner.position = position;
        partner.createdBy = actor;
        partner.createdAt = when;
        partner.updatedBy = actor;
        partner.updatedAt = when;
        return partner;
    }

    public void edit(String name, UUID logoId, String link, boolean visible, UUID actor, Instant when) {
        this.name = name;
        this.logoId = logoId;
        this.link = link;
        this.visible = visible;
        this.updatedBy = actor;
        this.updatedAt = when;
    }

    /** Réglage de liste : ni version ni auteur ne changent. */
    public void moveTo(int position) {
        this.position = position;
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public UUID getLogoId() {
        return logoId;
    }

    public String getLink() {
        return link;
    }

    public boolean isVisible() {
        return visible;
    }

    public int getPosition() {
        return position;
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
