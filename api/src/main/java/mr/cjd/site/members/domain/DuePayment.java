package mr.cjd.site.members.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/**
 * Paiement d'une cotisation, toujours lié à une recette de caisse (FR-004). Il ne se modifie pas : il s'annule par la
 * contre-passation de son opération de caisse ; il est alors « annulé » et ne compte plus dans le payé.
 */
@Entity
@Table(name = "due_payment")
public class DuePayment {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "due_id", nullable = false, updatable = false)
    private UUID dueId;

    @Column(name = "cash_transaction_id", nullable = false, updatable = false)
    private UUID cashTransactionId;

    @Column(nullable = false, updatable = false)
    private long amount;

    @Column(name = "paid_on", nullable = false)
    private LocalDate paidOn;

    @Column(name = "recorded_by", nullable = false, updatable = false)
    private UUID recordedBy;

    @Column(name = "recorded_at", nullable = false, updatable = false)
    private Instant recordedAt;

    @Column(length = 500)
    private String note;

    protected DuePayment() {}

    public DuePayment(UUID dueId, UUID cashTransactionId, long amount, LocalDate paidOn, UUID author, Instant now) {
        this.dueId = dueId;
        this.cashTransactionId = cashTransactionId;
        this.amount = amount;
        this.paidOn = paidOn;
        this.recordedBy = author;
        this.recordedAt = now;
    }

    /** Vraie date d'un versement repris (SPEC 038) ; la caisse a vérifié qu'elle était à confirmer. */
    void confirmPaidOn(LocalDate date) {
        this.paidOn = date;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public String getNote() {
        return note;
    }

    public UUID getId() {
        return id;
    }

    public UUID getDueId() {
        return dueId;
    }

    public UUID getCashTransactionId() {
        return cashTransactionId;
    }

    public long getAmount() {
        return amount;
    }

    public Instant getRecordedAt() {
        return recordedAt;
    }

    public LocalDate getPaidOn() {
        return paidOn;
    }
}
