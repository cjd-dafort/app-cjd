package mr.cjd.site.members.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;

/** Montant mensuel d'une catégorie pour un exercice ; pas de ligne = montant à confirmer (FR-002). */
@Entity
@Table(name = "due_scale_amount")
@IdClass(DueScaleAmount.Key.class)
public class DueScaleAmount {

    public record Key(int fiscalYear, MemberCategory category) implements Serializable {}

    @Id
    @Column(name = "fiscal_year")
    private int fiscalYear;

    @Id
    @Enumerated(EnumType.STRING)
    private MemberCategory category;

    @Column(nullable = false)
    private long amount;

    protected DueScaleAmount() {}

    public DueScaleAmount(int fiscalYear, MemberCategory category, long amount) {
        this.fiscalYear = fiscalYear;
        this.category = category;
        this.amount = amount;
    }

    public void setAmount(long amount) {
        this.amount = amount;
    }

    public int getFiscalYear() {
        return fiscalYear;
    }

    public MemberCategory getCategory() {
        return category;
    }

    public long getAmount() {
        return amount;
    }
}
