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
// Seules les colonnes modifiées sont écrites : changer le statut ne réécrit pas un partenaire supprimé entre-temps
// (007.2).
@DynamicUpdate
@Table(name = "grant_funding")
public class Grant {

    /** Champs saisis, déjà nettoyés et validés par {@link GrantService}. */
    public record Fields(
            String funder,
            String title,
            String titleAr,
            long grantedAmount,
            LocalDate startDate,
            LocalDate endDate,
            String agreementReference,
            UUID actionId,
            UUID partnerId,
            GrantStatus status) {}

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false)
    private String funder;

    @Column(nullable = false)
    private String title;

    @Column(name = "title_ar")
    private String titleAr;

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

    /** {@code ONGOING} ou {@code CLOSED} seulement : la version N-1 ne connaît que ces deux valeurs (R-01). */
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private GrantStatus storedStatus;

    /** Vrai : promise, pas encore démarrée ; sans effet sur une subvention clôturée. */
    @Column(name = "awaiting_start", nullable = false)
    private boolean awaitingStart;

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
        this.createdBy = author;
        this.createdAt = now;
    }

    public void update(Fields fields, UUID author, Instant now) {
        set(fields);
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
        this.titleAr = fields.titleAr();
        this.grantedAmount = fields.grantedAmount();
        this.startDate = fields.startDate();
        this.endDate = fields.endDate();
        this.agreementReference = fields.agreementReference();
        this.actionId = fields.actionId();
        this.partnerId = fields.partnerId();
        this.storedStatus = fields.status() == GrantStatus.CLOSED ? GrantStatus.CLOSED : GrantStatus.ONGOING;
        this.awaitingStart = fields.status() == GrantStatus.GRANTED;
    }

    private void touch(UUID author, Instant now) {
        this.updatedBy = author;
        this.updatedAt = now;
    }

    /** Clôturée : aucun nouveau rattachement, ceux existants sont gardés. */
    public boolean isClosed() {
        return storedStatus == GrantStatus.CLOSED;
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

    public String getTitleAr() {
        return titleAr;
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
        if (isClosed()) {
            return GrantStatus.CLOSED;
        }
        return awaitingStart ? GrantStatus.GRANTED : GrantStatus.ONGOING;
    }

    public int getVersion() {
        return version;
    }
}
