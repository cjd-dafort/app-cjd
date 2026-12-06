package mr.cjd.site.members.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/** Barème de cotisation d'un exercice (US2) : mensualité en MRU et délai de grâce mensuel. */
@Entity
@Table(name = "due_scale")
public class DueScale {

    @Id
    @Column(name = "fiscal_year")
    private int fiscalYear;

    @Column(nullable = false)
    private long amount;

    /** Jours après le 1er du mois au-delà desquels un mois impayé est « dû ». */
    @Column(name = "grace_days", nullable = false)
    private int graceDays;

    @Column(name = "updated_by", nullable = false)
    private UUID updatedBy;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private int version;

    protected DueScale() {}

    public DueScale(int fiscalYear) {
        this.fiscalYear = fiscalYear;
    }

    public void set(long amount, int graceDays, UUID admin, Instant now) {
        this.amount = amount;
        this.graceDays = graceDays;
        this.updatedBy = admin;
        this.updatedAt = now;
    }

    public int getFiscalYear() {
        return fiscalYear;
    }

    public long getAmount() {
        return amount;
    }

    public int getGraceDays() {
        return graceDays;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public int getVersion() {
        return version;
    }
}
