package mr.cjd.site.reports.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/**
 * Rattachement d'une opération de caisse à une subvention et/ou à une action (FR-005). Ligne à part : l'opération
 * elle-même n'est jamais modifiée. Un rattachement vidé est supprimé.
 */
@Entity
@Table(name = "transaction_allocation")
public class Allocation {

    @Id
    @Column(name = "transaction_id")
    private UUID transactionId;

    @Column(name = "grant_id")
    private UUID grantId;

    @Column(name = "action_id")
    private UUID actionId;

    @Column(name = "updated_by", nullable = false)
    private UUID updatedBy;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** {@code null} tant que la ligne n'est pas enregistrée : Spring Data la sait alors nouvelle. */
    @Version
    private Integer version;

    protected Allocation() {}

    public Allocation(UUID transactionId) {
        this.transactionId = transactionId;
    }

    public void set(UUID grantId, UUID actionId, UUID author, Instant now) {
        this.grantId = grantId;
        this.actionId = actionId;
        this.updatedBy = author;
        this.updatedAt = now;
    }

    public UUID getTransactionId() {
        return transactionId;
    }

    public UUID getGrantId() {
        return grantId;
    }

    public UUID getActionId() {
        return actionId;
    }

    public Integer getVersion() {
        return version;
    }
}
