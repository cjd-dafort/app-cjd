package mr.cjd.site.members.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.UUID;

/** Part d'un paiement imputée à un mois (R-04). La somme des parts d'un paiement ne dépasse pas son montant. */
@Entity
@Table(name = "due_payment_month")
@IdClass(DuePaymentMonth.Key.class)
public class DuePaymentMonth {

    public record Key(UUID paymentId, short month) implements Serializable {}

    @Id
    @Column(name = "payment_id")
    private UUID paymentId;

    @Id
    private short month;

    @Column(nullable = false)
    private long amount;

    protected DuePaymentMonth() {}

    public DuePaymentMonth(UUID paymentId, int month, long amount) {
        this.paymentId = paymentId;
        this.month = (short) month;
        this.amount = amount;
    }

    public UUID getPaymentId() {
        return paymentId;
    }

    public int getMonth() {
        return month;
    }

    public long getAmount() {
        return amount;
    }
}
