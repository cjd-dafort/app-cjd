package mr.cjd.site.cashbook.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/** Compte de trésorerie (US1) : son solde n'est jamais stocké, il se calcule à partir des opérations (ADR-0007). */
@Entity
@Table(name = "cash_account")
public class CashAccount {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AccountType type;

    @Column(name = "opening_balance", nullable = false)
    private long openingBalance;

    @Column(nullable = false)
    private boolean active;

    @Column(name = "created_by", nullable = false, updatable = false)
    private UUID createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @Version
    private int version;

    protected CashAccount() {}

    public CashAccount(String name, AccountType type, long openingBalance, UUID author, Instant now) {
        this.name = name;
        this.type = type;
        this.openingBalance = openingBalance;
        this.active = true;
        this.createdBy = author;
        this.createdAt = now;
    }

    public void rename(String name, UUID author, Instant now) {
        this.name = name;
        touch(author, now);
    }

    public void activate(boolean active, UUID author, Instant now) {
        this.active = active;
        touch(author, now);
    }

    /** FR-016 : le solde d'ouverture n'est modifiable que tant que le compte n'a aucune opération. */
    public void changeOpeningBalance(long openingBalance, boolean hasTransactions, UUID author, Instant now) {
        if (openingBalance == this.openingBalance) {
            return;
        }
        if (hasTransactions) {
            throw CashErrors.conflict(
                    "Ce compte a des opérations, un contrôle ou une clôture : son solde d'ouverture ne peut plus changer.");
        }
        this.openingBalance = openingBalance;
        touch(author, now);
    }

    private void touch(UUID author, Instant now) {
        this.updatedBy = author;
        this.updatedAt = now;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public AccountType getType() {
        return type;
    }

    public long getOpeningBalance() {
        return openingBalance;
    }

    public boolean isActive() {
        return active;
    }

    public int getVersion() {
        return version;
    }
}
