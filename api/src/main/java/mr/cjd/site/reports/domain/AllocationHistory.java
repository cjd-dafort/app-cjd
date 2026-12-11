package mr.cjd.site.reports.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.UuidGenerator;

/** Trace d'un changement de rattachement : qui, quand, avant, après. Ajout seulement. */
@Entity
@Immutable
@Table(name = "transaction_allocation_history")
public class AllocationHistory {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "transaction_id", nullable = false, updatable = false)
    private UUID transactionId;

    @Column(name = "grant_before", updatable = false)
    private UUID grantBefore;

    @Column(name = "grant_after", updatable = false)
    private UUID grantAfter;

    @Column(name = "action_before", updatable = false)
    private UUID actionBefore;

    @Column(name = "action_after", updatable = false)
    private UUID actionAfter;

    @Column(name = "changed_by", nullable = false, updatable = false)
    private UUID changedBy;

    @Column(name = "changed_at", nullable = false, updatable = false)
    private Instant changedAt;

    protected AllocationHistory() {}

    public AllocationHistory(
            UUID transactionId,
            UUID grantBefore,
            UUID grantAfter,
            UUID actionBefore,
            UUID actionAfter,
            UUID changedBy,
            Instant changedAt) {
        this.transactionId = transactionId;
        this.grantBefore = grantBefore;
        this.grantAfter = grantAfter;
        this.actionBefore = actionBefore;
        this.actionAfter = actionAfter;
        this.changedBy = changedBy;
        this.changedAt = changedAt;
    }

    public UUID getTransactionId() {
        return transactionId;
    }

    public UUID getGrantBefore() {
        return grantBefore;
    }

    public UUID getGrantAfter() {
        return grantAfter;
    }

    public UUID getActionBefore() {
        return actionBefore;
    }

    public UUID getActionAfter() {
        return actionAfter;
    }

    public UUID getChangedBy() {
        return changedBy;
    }

    public Instant getChangedAt() {
        return changedAt;
    }
}
