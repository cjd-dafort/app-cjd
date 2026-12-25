package mr.cjd.site.cashbook.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.UuidGenerator;

/** Contrôle de caisse (SPEC 013.3) : espèces comptées face au solde théorique. Jamais modifié. */
@Entity
@Immutable
@Table(name = "cash_count")
public class CashCount {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    @Column(name = "theoretical_balance", nullable = false)
    private long theoreticalBalance;

    @Column(name = "counted_amount", nullable = false)
    private long countedAmount;

    /** Opération « Écart de caisse » ; nulle quand la caisse est juste. */
    @Column(name = "transaction_id")
    private UUID transactionId;

    @Column(name = "counted_by", nullable = false)
    private UUID countedBy;

    @Column(name = "counted_at", nullable = false)
    private Instant countedAt;

    protected CashCount() {}

    public CashCount(UUID accountId, long theoretical, long counted, UUID transactionId, UUID author, Instant now) {
        this.accountId = accountId;
        this.theoreticalBalance = theoretical;
        this.countedAmount = counted;
        this.transactionId = transactionId;
        this.countedBy = author;
        this.countedAt = now;
    }

    public UUID getAccountId() {
        return accountId;
    }

    public long gap() {
        return countedAmount - theoreticalBalance;
    }

    public UUID getCountedBy() {
        return countedBy;
    }

    public Instant getCountedAt() {
        return countedAt;
    }
}
