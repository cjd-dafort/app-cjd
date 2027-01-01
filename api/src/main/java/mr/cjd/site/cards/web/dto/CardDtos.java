package mr.cjd.site.cards.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.cards.domain.CardService;
import mr.cjd.site.cards.domain.MembershipCard;
import mr.cjd.site.cards.domain.PublicStatus;
import mr.cjd.site.cards.domain.VerificationCode;
import mr.cjd.site.cards.infra.QrCode;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.members.api.MemberDirectory.Eligibility;
import mr.cjd.site.members.api.MemberDirectory.MemberSummary;

/** Réponses du backoffice des cartes (contracts/cards-api.md). */
public final class CardDtos {

    private CardDtos() {}

    /**
     * Une carte : {@code status} est le statut affiché (VALID devient ACTIVE pour le backoffice, EXPIRED si l'exercice
     * est passé) ; le code et l'URL ne sont renseignés que pour la carte active du panneau.
     */
    public record CardDto(
            UUID id,
            UUID memberId,
            int fiscalYear,
            String fiscalYearLabel,
            String memberNumber,
            String printedName,
            String category,
            String categoryLabel,
            String status,
            boolean expired,
            String revocationReason,
            String revocationReasonLabel,
            Instant issuedAt,
            Instant validUntil,
            boolean dueAlert,
            int verificationCount,
            Instant lastVerifiedAt,
            String verificationCode,
            String verificationUrl,
            String revocationNote,
            String revokedByName,
            Instant revokedAt) {

        /** Carte révoquée vue par le backoffice : son code et l'auteur de la révocation (SPEC 021.1, FR-005). */
        public CardDto revokedBy(String name, String code) {
            return new CardDto(
                    id,
                    memberId,
                    fiscalYear,
                    fiscalYearLabel,
                    memberNumber,
                    printedName,
                    category,
                    categoryLabel,
                    status,
                    expired,
                    revocationReason,
                    revocationReasonLabel,
                    issuedAt,
                    validUntil,
                    dueAlert,
                    verificationCount,
                    lastVerifiedAt,
                    VerificationCode.display(code),
                    verificationUrl,
                    revocationNote,
                    name,
                    revokedAt);
        }

        public static CardDto of(MembershipCard card, Instant now, boolean dueAlert) {
            return of(card, now, dueAlert, null);
        }

        public static CardDto of(MembershipCard card, Instant now, boolean dueAlert, String verificationUrl) {
            var shown = CardService.listStatus(card, now);
            return new CardDto(
                    card.getId(),
                    card.getMemberId(),
                    card.getFiscalYear(),
                    card.fiscalYearLabel(),
                    card.memberNumberLabel(),
                    card.getPrintedName(),
                    card.getCategory().isEmpty() ? null : card.getCategory(),
                    CardService.categoryLabel(card.getCategory()),
                    shown == PublicStatus.VALID ? "ACTIVE" : shown.name(),
                    shown == PublicStatus.EXPIRED,
                    card.getRevocationReason() == null
                            ? null
                            : card.getRevocationReason().name(),
                    card.getRevocationReason() == null
                            ? null
                            : card.getRevocationReason().label(),
                    card.getIssuedAt(),
                    card.getValidUntil(),
                    dueAlert,
                    card.getVerificationCount(),
                    card.getLastVerifiedAt(),
                    verificationUrl == null ? null : VerificationCode.display(card.getVerificationCode()),
                    verificationUrl,
                    card.getRevocationNote(),
                    null,
                    card.getRevokedAt());
        }
    }

    public record CardList(int fiscalYear, String fiscalYearLabel, List<CardDto> cards) {}

    public record MemberDto(
            UUID id,
            String name,
            String category,
            String categoryLabel,
            String memberNumber,
            boolean hasPhoto,
            boolean active) {

        public static MemberDto of(MemberSummary member) {
            return new MemberDto(
                    member.id(),
                    member.name(),
                    member.category(),
                    member.categoryLabel(),
                    member.memberNumber() == null ? null : MemberNumbers.format(member.memberNumber()),
                    member.hasPhoto(),
                    member.active());
        }
    }

    public record EligibilityDto(
            int fiscalYear,
            String fiscalYearLabel,
            boolean eligible,
            String dueStatus,
            String reason,
            String dueSummary,
            String paidThrough) {

        public static EligibilityDto of(Eligibility e) {
            return new EligibilityDto(
                    e.fiscalYear(),
                    e.fiscalYear() + "-" + (e.fiscalYear() + 1),
                    e.eligible(),
                    e.dueStatus(),
                    e.reason(),
                    e.dueSummary(),
                    e.paidThrough());
        }
    }

    /** {@code qr} : tracé du QR de l'aperçu (carte active, sinon carte révoquée de l'exercice), nul sans carte. */
    public record MemberCardDto(
            MemberDto member,
            EligibilityDto eligibility,
            CardDto activeCard,
            QrCode.Svg qr,
            CardService.ClubView club,
            List<CardDto> history) {}

    public record SheetRequest(List<UUID> cardIds) {}

    public record RevokeRequest(String reason, String note) {}
}
