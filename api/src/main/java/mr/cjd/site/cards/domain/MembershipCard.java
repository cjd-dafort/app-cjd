package mr.cjd.site.cards.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.UUID;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.MemberNumbers;
import org.springframework.data.domain.Persistable;
import org.springframework.http.HttpStatus;

/**
 * Carte de membre (data-model.md). Une carte est un document : elle copie à l'émission le nom, la catégorie et le
 * numéro, et ne se modifie plus ; on la réémet. Aucune donnée de contact ni montant.
 */
@Entity
@Table(name = "membership_card")
public class MembershipCard implements Persistable<UUID> {

    /** Fuseau du club (UTC+0, sans heure d'été). */
    public static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");

    public static final int NOTE_MAX = 200;

    /** UUID v7 attribué à l'émission : la réémission doit le connaître avant l'insertion. */
    @Id
    private UUID id;

    @Column(name = "member_id", nullable = false, updatable = false)
    private UUID memberId;

    @Column(name = "fiscal_year", nullable = false, updatable = false)
    private int fiscalYear;

    @Column(name = "verification_code", nullable = false, updatable = false)
    private String verificationCode;

    @Column(name = "member_number", nullable = false, updatable = false)
    private int memberNumber;

    @Column(name = "printed_name", nullable = false, updatable = false)
    private String printedName;

    @Column(nullable = false, updatable = false)
    private String category;

    @Column(name = "issued_at", nullable = false, updatable = false)
    private Instant issuedAt;

    @Column(name = "issued_by", nullable = false, updatable = false)
    private UUID issuedBy;

    @Column(name = "valid_until", nullable = false, updatable = false)
    private Instant validUntil;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CardStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "revocation_reason")
    private RevocationReason revocationReason;

    @Column(name = "revocation_note")
    private String revocationNote;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "revoked_by")
    private UUID revokedBy;

    @Column(name = "replaced_by")
    private UUID replacedBy;

    @Column(name = "verification_count", nullable = false)
    private int verificationCount;

    @Column(name = "last_verified_at")
    private Instant lastVerifiedAt;

    @Version
    private int version;

    /** Identifiant attribué par l'application : la carte est nouvelle tant qu'elle n'est pas enregistrée. */
    @Transient
    private boolean fresh;

    protected MembershipCard() {}

    /** Ce qu'une carte imprime du membre au moment de l'émission. */
    public record Holder(UUID memberId, int memberNumber, String printedName, String category) {}

    public static MembershipCard issue(Holder holder, int fiscalYear, String code, UUID author, Instant now) {
        return issue(newId(now), holder, fiscalYear, code, author, now);
    }

    public static MembershipCard issue(UUID id, Holder holder, int fiscalYear, String code, UUID author, Instant now) {
        var card = new MembershipCard();
        card.id = id;
        card.fresh = true;
        card.memberId = holder.memberId();
        card.memberNumber = holder.memberNumber();
        card.printedName = holder.printedName();
        card.category = holder.category() == null ? "" : holder.category();
        card.fiscalYear = fiscalYear;
        card.verificationCode = code;
        card.issuedAt = now;
        card.issuedBy = author;
        card.validUntil = endOfFiscalYear(fiscalYear);
        card.status = CardStatus.ACTIVE;
        return card;
    }

    private static final java.security.SecureRandom RANDOM = new java.security.SecureRandom();

    /** UUID version 7 (RFC 9562) : 48 bits d'horodatage en millisecondes, puis aléa. */
    public static UUID newId(Instant now) {
        long millis = now.toEpochMilli();
        long high = (millis << 16) | 0x7000L | (RANDOM.nextInt() & 0x0FFFL);
        long low = (RANDOM.nextLong() & 0x3FFFFFFFFFFFFFFFL) | 0x8000000000000000L;
        return new UUID(high, low);
    }

    /** 31 août de l'année de fin de l'exercice, 23:59:59 heure de Nouakchott (research.md R-04). */
    public static Instant endOfFiscalYear(int fiscalYear) {
        return LocalDate.of(fiscalYear + 1, 8, 31)
                .atTime(LocalTime.of(23, 59, 59))
                .atZone(ZONE)
                .toInstant();
    }

    public boolean isExpired(Instant now) {
        return now.isAfter(validUntil);
    }

    /** Révocation (FR-008) : définitive, motif obligatoire. */
    public void revoke(RevocationReason reason, UUID author, Instant now) {
        revoke(reason, null, author, now);
    }

    public void revoke(RevocationReason reason, String note, UUID author, Instant now) {
        if (reason == null) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT, "Motif manquant", "Choisissez le motif de révocation.");
        }
        var precision = note == null || note.isBlank() ? null : note.strip();
        if (precision != null && precision.length() > NOTE_MAX) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Précision trop longue",
                    "La précision est limitée à " + NOTE_MAX + " caractères.");
        }
        requireActive();
        this.status = CardStatus.REVOKED;
        this.revocationReason = reason;
        this.revocationNote = precision;
        this.revokedAt = now;
        this.revokedBy = author;
    }

    /** Remplacement par une carte réémise (FR-008) : définitif. */
    public void replaceBy(UUID newCard, UUID author, Instant now) {
        requireActive();
        this.status = CardStatus.REPLACED;
        this.replacedBy = newCard;
        this.revokedAt = now;
        this.revokedBy = author;
    }

    private void requireActive() {
        if (status != CardStatus.ACTIVE) {
            throw new ApiError(
                    HttpStatus.CONFLICT,
                    "Action impossible",
                    "Cette carte n'est plus active : elle a déjà été révoquée ou remplacée.");
        }
    }

    public String memberNumberLabel() {
        return MemberNumbers.format(memberNumber);
    }

    public String fiscalYearLabel() {
        return fiscalYear + "-" + (fiscalYear + 1);
    }

    @PostLoad
    @PostPersist
    void stored() {
        fresh = false;
    }

    @Override
    public boolean isNew() {
        return fresh;
    }

    @Override
    public UUID getId() {
        return id;
    }

    public UUID getMemberId() {
        return memberId;
    }

    public int getFiscalYear() {
        return fiscalYear;
    }

    public String getVerificationCode() {
        return verificationCode;
    }

    public int getMemberNumber() {
        return memberNumber;
    }

    public String getPrintedName() {
        return printedName;
    }

    public String getCategory() {
        return category;
    }

    public Instant getIssuedAt() {
        return issuedAt;
    }

    public UUID getIssuedBy() {
        return issuedBy;
    }

    public Instant getValidUntil() {
        return validUntil;
    }

    public CardStatus getStatus() {
        return status;
    }

    public RevocationReason getRevocationReason() {
        return revocationReason;
    }

    public String getRevocationNote() {
        return revocationNote;
    }

    public UUID getRevokedBy() {
        return revokedBy;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }

    public UUID getReplacedBy() {
        return replacedBy;
    }

    public int getVerificationCount() {
        return verificationCount;
    }

    public Instant getLastVerifiedAt() {
        return lastVerifiedAt;
    }

    public int getVersion() {
        return version;
    }
}
