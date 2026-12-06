package mr.cjd.site.members.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/**
 * Cotisation d'un membre pour un exercice (FR-003). Créée à la première exception ou au premier paiement ; sans
 * exception, le montant dû vient du barème.
 */
@Entity
@Table(name = "due")
public class Due {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "member_id", nullable = false, updatable = false)
    private UUID memberId;

    @Column(name = "fiscal_year", nullable = false, updatable = false)
    private int fiscalYear;

    @Column(name = "custom_amount")
    private Long customAmount;

    @Column(name = "custom_reason")
    private String customReason;

    @Version
    private int version;

    protected Due() {}

    public Due(UUID memberId, int fiscalYear) {
        this.memberId = memberId;
        this.fiscalYear = fiscalYear;
    }

    /** Réduction ou exonération (0) motivée, qui remplace le barème pour ce membre (US2-3). */
    public void setException(long amount, String reason) {
        this.customAmount = amount;
        this.customReason = reason;
    }

    public void clearException() {
        this.customAmount = null;
        this.customReason = null;
    }

    public UUID getId() {
        return id;
    }

    public UUID getMemberId() {
        return memberId;
    }

    public int getFiscalYear() {
        return fiscalYear;
    }

    public Long getCustomAmount() {
        return customAmount;
    }

    public String getCustomReason() {
        return customReason;
    }
}
