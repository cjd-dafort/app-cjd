package mr.cjd.site.reports.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.UuidGenerator;

/** Subvention (FR-004) : montant accordé par un bailleur pour une période ; chiffres calculés par {@link GrantFigures}. */
@Entity
// Seules les colonnes modifiées sont écrites : clôturer ne réécrit pas un partenaire supprimé entre-temps (007.2).
@DynamicUpdate
@Table(name = "grant_funding")
public class Grant {

    /** Champs saisis, déjà nettoyés et validés par {@link GrantService}. */
    public record Fields(
            String funder,
            String title,
            long grantedAmount,
            LocalDate startDate,
            LocalDate endDate,
            String agreementReference,
            UUID actionId,
            UUID partnerId) {}

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false)
    private String funder;

    @Column(nullable = false)
    private String title;

    @Column(name = "granted_amount", nullable = false)
    private long grantedAmount;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "agreement_reference")
    private String agreementReference;

    @Column(name = "agreement_key")
    private String agreementKey;

    @Column(name = "agreement_size")
    private Long agreementSize;

    @Column(name = "action_id")
    private UUID actionId;

    @Column(name = "partner_id")
    private UUID partnerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private GrantStatus status;

    @Column(name = "created_by", nullable = false, updatable = false)
    private UUID createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @Version
    private int version;

    protected Grant() {}

    public Grant(Fields fields, UUID author, Instant now) {
        set(fields);
        this.status = GrantStatus.ONGOING;
        this.createdBy = author;
        this.createdAt = now;
    }

    public void update(Fields fields, UUID author, Instant now) {
        set(fields);
        touch(author, now);
    }

    public void close(UUID author, Instant now) {
        this.status = GrantStatus.CLOSED;
        touch(author, now);
    }

    public void reopen(UUID author, Instant now) {
        this.status = GrantStatus.ONGOING;
        touch(author, now);
    }

    /** Remplace la convention ; renvoie la clé de l'ancien fichier (à supprimer) ou {@code null}. */
    public String attachAgreement(String key, long size, UUID author, Instant now) {
        var previous = agreementKey;
        this.agreementKey = key;
        this.agreementSize = size;
        touch(author, now);
        return previous;
    }

    private void set(Fields fields) {
        this.funder = fields.funder();
        this.title = fields.title();
        this.grantedAmount = fields.grantedAmount();
        this.startDate = fields.startDate();
        this.endDate = fields.endDate();
        this.agreementReference = fields.agreementReference();
        this.actionId = fields.actionId();
        this.partnerId = fields.partnerId();
    }

    private void touch(UUID author, Instant now) {
        this.updatedBy = author;
        this.updatedAt = now;
    }

    public boolean isOngoing() {
        return status == GrantStatus.ONGOING;
    }

    public UUID getId() {
        return id;
    }

    public String getFunder() {
        return funder;
    }

    public String getTitle() {
        return title;
    }

    public long getGrantedAmount() {
        return grantedAmount;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public String getAgreementReference() {
        return agreementReference;
    }

    public String getAgreementKey() {
        return agreementKey;
    }

    public Long getAgreementSize() {
        return agreementSize;
    }

    public UUID getActionId() {
        return actionId;
    }

    public UUID getPartnerId() {
        return partnerId;
    }

    public GrantStatus getStatus() {
        return status;
    }

    public int getVersion() {
        return version;
    }
}
