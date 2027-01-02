package mr.cjd.site.cashbook.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.UuidGenerator;

/**
 * Opération de caisse (FR-003) : recette, dépense ou transfert, montant entier en MRU. Elle est validée dès son
 * enregistrement, sauf une dépense au-dessus du seuil, qui attend la validation d'un administrateur autre que son
 * auteur (SPEC 035, FR-004). Une opération validée est immuable (FR-006) : elle ne se corrige que par contre-passation ; la base le
 * garantit aussi par un déclencheur ({@code cash_transaction_guard}).
 */
@Entity
@Table(name = "cash_transaction")
public class CashTransaction {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false)
    private TransactionType type;

    @Column(name = "transaction_date", nullable = false)
    private LocalDate date;

    @Column(nullable = false)
    private long amount;

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    @Column(name = "target_account_id")
    private UUID targetAccountId;

    @Column(name = "category_id")
    private UUID categoryId;

    @Column(nullable = false)
    private String label;

    private String payee;

    @Column(name = "donor_anonymous", nullable = false, updatable = false)
    private boolean donorAnonymous;

    @Column(name = "donor_name_public", nullable = false, updatable = false)
    private boolean donorNamePublic;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TransactionStatus status;

    @Column(name = "created_by", nullable = false, updatable = false)
    private UUID createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @Column(name = "decided_by")
    private UUID decidedBy;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "reject_reason")
    private String rejectReason;

    @Column(name = "cancelled_by")
    private UUID cancelledBy;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancel_reason")
    private String cancelReason;

    @Column(name = "reversal_of_id", updatable = false)
    private UUID reversalOfId;

    /** Numéro posé par la base à l'enregistrement (SPEC 013.1, FR-003). */
    @Generated
    @Column(name = "number_year", insertable = false, updatable = false)
    private Integer numberYear;

    @Generated
    @Column(name = "number_seq", insertable = false, updatable = false)
    private Integer numberSeq;

    /** Écart de caisse (SPEC 013.3) : à valider même pour une recette, sans justificatif ni modification. */
    @Column(name = "count_gap", nullable = false, updatable = false)
    private boolean countGap;

    /** Transfert dont cette dépense porte les frais (SPEC 013.5) ; null sinon. */
    @Column(name = "fee_of_id", updatable = false)
    private UUID feeOfId;

    /** Opération reprise des classeurs du club (SPEC 038) : elle ne se modifie pas, même une dépense récente. */
    @Column(nullable = false, updatable = false)
    private boolean imported;

    /** Date provisoire, à remplacer une seule fois par la vraie (SPEC 038, FR-022). */
    @Column(name = "date_pending", nullable = false)
    private boolean datePending;

    /** Commun aux parts d'un versement réparti sur plusieurs exercices ; null sinon. */
    @Column(name = "date_group_id", updatable = false)
    private UUID dateGroupId;

    @Version
    private int version;

    protected CashTransaction() {}

    /** Les champs saisis d'une opération, déjà contrôlés par {@link TransactionRules}. */
    public record Fields(
            TransactionType type,
            LocalDate date,
            long amount,
            UUID accountId,
            UUID targetAccountId,
            UUID categoryId,
            String label,
            String payee,
            boolean donorAnonymous,
            boolean donorNamePublic) {

        /** Opération sans choix de donateur : tout sauf un don saisi à la main (SPEC 013.4). */
        public Fields(
                TransactionType type,
                LocalDate date,
                long amount,
                UUID accountId,
                UUID targetAccountId,
                UUID categoryId,
                String label,
                String payee) {
            this(type, date, amount, accountId, targetAccountId, categoryId, label, payee, false, false);
        }
    }

    public static CashTransaction record(Fields fields, UUID author, Instant now, long threshold) {
        var transaction = new CashTransaction();
        transaction.type = fields.type();
        transaction.apply(fields);
        transaction.status = statusFor(fields, threshold);
        transaction.createdBy = author;
        transaction.createdAt = now;
        return transaction;
    }

    /** Frais d'un transfert : une dépense comme les autres, liée à lui (SPEC 013.5). */
    static CashTransaction recordFee(Fields fields, UUID transfer, UUID author, Instant now, long threshold) {
        var transaction = record(fields, author, now, threshold);
        transaction.feeOfId = transfer;
        return transaction;
    }

    /** Opération reprise (SPEC 038) : déjà réglée, donc validée quel que soit son montant. */
    static CashTransaction recordImported(
            Fields fields, boolean datePending, UUID dateGroupId, UUID author, Instant now) {
        var transaction = record(fields, author, now, Long.MAX_VALUE);
        transaction.imported = true;
        transaction.datePending = datePending;
        transaction.dateGroupId = dateGroupId;
        return transaction;
    }

    /** Remplace la date provisoire d'un versement repris ; ni le montant ni le compte ne changent (FR-023). */
    void confirmDate(LocalDate actual, UUID user, Instant now) {
        if (!awaitsDate()) {
            throw CashErrors.conflict("La date de cette opération est déjà confirmée.")
                    .with("code", "DATE_NOT_PENDING");
        }
        this.date = actual;
        this.datePending = false;
        this.updatedBy = user;
        this.updatedAt = now;
    }

    private static TransactionStatus statusFor(Fields fields, long threshold) {
        return fields.type() == TransactionType.EXPENSE && fields.amount() > threshold
                ? TransactionStatus.PENDING
                : TransactionStatus.VALIDATED;
    }

    /** Écart d'un contrôle de caisse : attend la validation d'une autre personne, dépense comme recette. */
    static CashTransaction recordCountGap(Fields fields, UUID author, Instant now) {
        var transaction = record(fields, author, now, 0);
        transaction.status = TransactionStatus.PENDING;
        transaction.countGap = true;
        return transaction;
    }

    /** Valide une dépense en attente (FR-005) : administrateur, et jamais l'auteur de la saisie. */
    public void validate(UUID admin, Instant now) {
        requirePending();
        if (admin.equals(createdBy)) {
            throw CashErrors.forbidden(CashErrors.OTHER_VALIDATOR);
        }
        this.status = TransactionStatus.VALIDATED;
        this.decidedBy = admin;
        this.decidedAt = now;
    }

    /** Délai d'annulation d'une validation à l'écran (8 s), plus une marge pour le réseau (SPEC 011.3, FR-008). */
    static final Duration UNDO_WINDOW = Duration.ofSeconds(13);

    /** Remet « À valider » une opération que la même personne vient de valider (SPEC 011.3, US3). */
    public void undoValidation(UUID admin, Instant now) {
        if (status != TransactionStatus.VALIDATED || decidedBy == null || reversalOfId != null) {
            throw CashErrors.conflict("Cette validation ne peut plus être annulée.");
        }
        if (!admin.equals(decidedBy)) {
            throw CashErrors.forbidden("Seule la personne qui a validé peut annuler la validation.");
        }
        if (now.isAfter(decidedAt.plus(UNDO_WINDOW))) {
            throw CashErrors.conflict("Le délai pour annuler la validation est passé.");
        }
        this.status = TransactionStatus.PENDING;
        this.decidedBy = null;
        this.decidedAt = null;
    }

    /** Rejette une dépense en attente, avec un motif obligatoire ; sans effet sur le solde. */
    public void reject(UUID admin, String reason, Instant now) {
        requirePending();
        if (admin.equals(createdBy)) {
            throw CashErrors.forbidden(CashErrors.OTHER_VALIDATOR);
        }
        this.status = TransactionStatus.REJECTED;
        this.rejectReason = reason;
        this.decidedBy = admin;
        this.decidedAt = now;
    }

    /** Dépense « Enregistrée » : comptée sans qu'un administrateur ait eu à décider (SPEC 035). */
    public boolean recordedExpense() {
        return type == TransactionType.EXPENSE
                && status == TransactionStatus.VALIDATED
                && decidedBy == null
                && reversalOfId == null;
    }

    private boolean notValidated() {
        return status == TransactionStatus.PENDING || status == TransactionStatus.REJECTED || recordedExpense();
    }

    /** Délai pendant lequel une dépense non validée reste modifiable (SPEC 013 fonctionnelle, US5.1). */
    static final Duration EDIT_WINDOW = Duration.ofDays(7);

    /** Règle de « Modifier » (SPEC 013.1, FR-002) : dépense non validée, par son auteur, depuis moins de 7 jours. */
    public boolean editableBy(UUID user, Instant now) {
        return type == TransactionType.EXPENSE
                && !countGap
                && !imported
                && feeOfId == null
                && notValidated()
                && user.equals(createdBy)
                && now.isBefore(createdAt.plus(EDIT_WINDOW));
    }

    /**
     * Modifie une dépense non validée, par son auteur seulement. En attente ou refusée, elle reste à valider ;
     * « Enregistrée », elle le reste tant qu'elle ne dépasse pas le seuil.
     */
    public void edit(Fields fields, UUID author, Instant now, long threshold) {
        if (!notValidated()) {
            throw CashErrors.conflict("Une opération validée ou annulée ne se modifie pas : annulez-la plutôt.");
        }
        if (imported) {
            throw CashErrors.conflict("Une opération reprise ne se modifie pas : annulez-la plutôt.");
        }
        if (countGap) {
            throw CashErrors.conflict("Un écart de caisse ne se modifie pas : refaites le contrôle.");
        }
        if (feeOfId != null) {
            throw CashErrors.conflict("Les frais d'un transfert ne se modifient pas : annulez le transfert.");
        }
        if (!author.equals(createdBy)) {
            throw CashErrors.forbidden("Seule la personne qui a saisi cette dépense peut la modifier.");
        }
        if (!now.isBefore(createdAt.plus(EDIT_WINDOW))) {
            throw CashErrors.conflict("Cette dépense a plus de 7 jours : elle ne se modifie plus.");
        }
        if (fields.type() != type) {
            throw CashErrors.field("type", "Le type d'une opération ne change pas.");
        }
        boolean recorded = recordedExpense();
        apply(fields);
        // En attente ou refusée, elle reste à valider : baisser le montant ne contourne ni l'attente ni le refus.
        this.status = recorded ? statusFor(fields, threshold) : TransactionStatus.PENDING;
        this.rejectReason = null;
        this.decidedBy = null;
        this.decidedAt = null;
        this.updatedBy = author;
        this.updatedAt = now;
    }

    /**
     * Annule une opération validée par contre-passation (FR-006, FR-015) : l'originale passe « Annulée » et reste
     * visible ; l'opération inverse, liée à elle, est validée d'office et datée du jour de l'annulation.
     */
    public CashTransaction cancel(UUID admin, String reason, Instant now, LocalDate today) {
        if (reversalOfId != null) {
            throw CashErrors.conflict("Une contre-passation ne s'annule pas : saisissez l'opération correcte.");
        }
        if (status != TransactionStatus.VALIDATED) {
            throw CashErrors.conflict("Seule une opération validée peut être annulée.");
        }
        this.status = TransactionStatus.CANCELLED;
        this.cancelledBy = admin;
        this.cancelledAt = now;
        this.cancelReason = reason;
        var reversal = new CashTransaction();
        reversal.type = type;
        reversal.date = today;
        reversal.amount = amount;
        reversal.accountId = accountId;
        reversal.targetAccountId = targetAccountId;
        reversal.categoryId = categoryId;
        reversal.label = abbreviate("Annulation — " + label, 140);
        reversal.payee = payee;
        reversal.donorAnonymous = donorAnonymous;
        reversal.donorNamePublic = donorNamePublic;
        reversal.status = TransactionStatus.VALIDATED;
        reversal.createdBy = admin;
        reversal.createdAt = now;
        reversal.reversalOfId = id;
        return reversal;
    }

    /** Effet de l'opération sur un compte, en MRU signés (research R-03) ; 0 si elle ne compte pas (encore). */
    public long effectOn(UUID account) {
        if (status != TransactionStatus.VALIDATED && status != TransactionStatus.CANCELLED) {
            return 0;
        }
        long effect = 0;
        if (account.equals(accountId)) {
            effect = type == TransactionType.INCOME ? amount : -amount;
        } else if (account.equals(targetAccountId)) {
            effect = amount;
        }
        return reversalOfId == null ? effect : -effect;
    }

    /** Remet « À valider » une dépense que la même personne vient de refuser (SPEC 013.8). */
    public void undoRejection(UUID admin, Instant now) {
        if (status != TransactionStatus.REJECTED || decidedBy == null) {
            throw CashErrors.conflict("Ce refus ne peut plus être annulé.");
        }
        if (!admin.equals(decidedBy)) {
            throw CashErrors.forbidden("Seule la personne qui a refusé peut annuler le refus.");
        }
        if (now.isAfter(decidedAt.plus(UNDO_WINDOW))) {
            throw CashErrors.conflict("Le délai d'annulation du refus est passé.");
        }
        this.status = TransactionStatus.PENDING;
        this.rejectReason = null;
        this.decidedBy = null;
        this.decidedAt = null;
    }

    private void apply(Fields fields) {
        this.date = fields.date();
        this.amount = fields.amount();
        this.accountId = fields.accountId();
        this.targetAccountId = fields.targetAccountId();
        this.categoryId = fields.categoryId();
        this.label = fields.label();
        this.payee = fields.payee();
        this.donorAnonymous = fields.donorAnonymous();
        this.donorNamePublic = fields.donorNamePublic();
    }

    private void requirePending() {
        if (status != TransactionStatus.PENDING) {
            throw CashErrors.alreadyHandled();
        }
    }

    private static String abbreviate(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max - 1) + "…";
    }

    public UUID getId() {
        return id;
    }

    public TransactionType getType() {
        return type;
    }

    public LocalDate getDate() {
        return date;
    }

    public long getAmount() {
        return amount;
    }

    public UUID getAccountId() {
        return accountId;
    }

    public UUID getTargetAccountId() {
        return targetAccountId;
    }

    public UUID getCategoryId() {
        return categoryId;
    }

    public String getLabel() {
        return label;
    }

    public boolean isDonorAnonymous() {
        return donorAnonymous;
    }

    public boolean isDonorNamePublic() {
        return donorNamePublic;
    }

    public String getPayee() {
        return payee;
    }

    public TransactionStatus getStatus() {
        return status;
    }

    public UUID getCreatedBy() {
        return createdBy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public UUID getDecidedBy() {
        return decidedBy;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }

    public String getRejectReason() {
        return rejectReason;
    }

    public UUID getCancelledBy() {
        return cancelledBy;
    }

    public Instant getCancelledAt() {
        return cancelledAt;
    }

    public String getCancelReason() {
        return cancelReason;
    }

    public boolean isCountGap() {
        return countGap;
    }

    public UUID getReversalOfId() {
        return reversalOfId;
    }

    public UUID getFeeOfId() {
        return feeOfId;
    }

    public boolean isImported() {
        return imported;
    }

    /** Date encore provisoire ; une opération annulée n'en attend plus. */
    public boolean awaitsDate() {
        return datePending && status == TransactionStatus.VALIDATED;
    }

    public UUID getDateGroupId() {
        return dateGroupId;
    }

    /** « OP-2026-0142 » : exercice puis compteur sur quatre chiffres au moins. */
    public String getNumber() {
        return String.format("OP-%d-%04d", numberYear, numberSeq);
    }

    public int getVersion() {
        return version;
    }
}
