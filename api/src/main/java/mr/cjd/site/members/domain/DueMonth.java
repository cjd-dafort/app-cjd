package mr.cjd.site.members.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.UUID;

/**
 * Mois figé d'une cotisation (R-02) : son montant ne suit plus le barème, la catégorie ni l'exemption. Écrit avant tout
 * changement, ou à l'encaissement du mois.
 */
@Entity
@Table(name = "due_month")
@IdClass(DueMonth.Key.class)
public class DueMonth {

    public record Key(UUID dueId, short month) implements Serializable {}

    @Id
    @Column(name = "due_id")
    private UUID dueId;

    @Id
    private short month;

    @Column(nullable = false)
    private long amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DueOrigin origin;

    @Enumerated(EnumType.STRING)
    private MemberCategory category;

    protected DueMonth() {}

    public DueMonth(UUID dueId, int month, long amount, DueOrigin origin, MemberCategory category) {
        this.dueId = dueId;
        this.month = (short) month;
        this.amount = amount;
        this.origin = origin;
        this.category = category;
    }

    public void set(long amount, DueOrigin origin) {
        this.amount = amount;
        this.origin = origin;
    }

    public UUID getDueId() {
        return dueId;
    }

    public int getMonth() {
        return month;
    }

    public long getAmount() {
        return amount;
    }

    public DueOrigin getOrigin() {
        return origin;
    }

    public MemberCategory getCategory() {
        return category;
    }
}
