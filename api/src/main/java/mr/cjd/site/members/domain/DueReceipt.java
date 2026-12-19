package mr.cjd.site.members.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/**
 * Reçu de cotisation remis au membre (FR-009), à ne pas confondre avec le justificatif {@code CashReceipt}. Son numéro
 * n'est jamais réutilisé ; il est « annulé » quand la recette du paiement l'est.
 */
@Entity
@Table(name = "due_receipt")
public class DueReceipt {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "payment_id", nullable = false, updatable = false)
    private UUID paymentId;

    /** Exercice de la date du paiement, qui peut différer de l'exercice cotisé. */
    @Column(name = "fiscal_year", nullable = false, updatable = false)
    private int fiscalYear;

    @Column(nullable = false, updatable = false)
    private int number;

    @Column(name = "issued_at", nullable = false, updatable = false)
    private Instant issuedAt;

    protected DueReceipt() {}

    public DueReceipt(UUID paymentId, int fiscalYear, int number, Instant now) {
        this.paymentId = paymentId;
        this.fiscalYear = fiscalYear;
        this.number = number;
        this.issuedAt = now;
    }

    /** {@code CJD-2026-0001} ; au-delà de 9999, le nombre s'allonge. */
    public String label() {
        return String.format(Locale.ROOT, "CJD-%d-%04d", fiscalYear, number);
    }

    public UUID getId() {
        return id;
    }

    public UUID getPaymentId() {
        return paymentId;
    }

    public Instant getIssuedAt() {
        return issuedAt;
    }
}
