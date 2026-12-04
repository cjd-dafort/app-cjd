package mr.cjd.site.cashbook.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/**
 * Justificatif d'une opération (FR-004, FR-007) : un fichier privé, envoyé avant l'opération puis rattaché à elle
 * (research R-05). Un justificatif jamais rattaché est supprimé après 24 h.
 */
@Entity
@Table(name = "cash_receipt")
public class CashReceipt {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "storage_key", nullable = false, updatable = false)
    private String storageKey;

    @Column(name = "content_type", nullable = false, updatable = false)
    private String contentType;

    @Column(nullable = false, updatable = false)
    private long size;

    @Column(name = "uploaded_by", nullable = false, updatable = false)
    private UUID uploadedBy;

    @Column(name = "uploaded_at", nullable = false, updatable = false)
    private Instant uploadedAt;

    @Column(name = "transaction_id")
    private UUID transactionId;

    /** Opération dont ce justificatif a été retiré (remplacé) : il est conservé, jamais purgé (V013_1). */
    @Column(name = "replaced_from")
    private UUID replacedFrom;

    protected CashReceipt() {}

    public CashReceipt(String storageKey, String contentType, long size, UUID uploadedBy, Instant uploadedAt) {
        this.storageKey = storageKey;
        this.contentType = contentType;
        this.size = size;
        this.uploadedBy = uploadedBy;
        this.uploadedAt = uploadedAt;
    }

    /**
     * Rattache le justificatif à une opération ; refuse un justificatif déjà rattaché à une autre, ou remplacé : un
     * justificatif retiré est archivé et ne justifie pas une seconde dépense (revue de sécurité).
     */
    public void attachTo(UUID transaction) {
        if (replacedFrom != null) {
            throw CashErrors.field(
                    "receiptId", "Ce justificatif a été remplacé et reste archivé : envoyez un nouveau fichier.");
        }
        if (transactionId != null && !transactionId.equals(transaction)) {
            throw CashErrors.field("receiptId", "Ce justificatif est déjà joint à une autre opération.");
        }
        this.transactionId = transaction;
    }

    public void detach() {
        this.replacedFrom = transactionId;
        this.transactionId = null;
    }

    public boolean isUploadedBy(UUID user) {
        return uploadedBy.equals(user);
    }

    public UUID getId() {
        return id;
    }

    public String getStorageKey() {
        return storageKey;
    }

    public String getContentType() {
        return contentType;
    }

    public long getSize() {
        return size;
    }

    public UUID getTransactionId() {
        return transactionId;
    }
}
