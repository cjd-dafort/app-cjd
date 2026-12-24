package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.cards.domain.MembershipCard;
import mr.cjd.site.cards.domain.PublicStatus;
import mr.cjd.site.cards.domain.RevocationReason;
import mr.cjd.site.members.api.MemberNumbers;
import org.junit.jupiter.api.Test;

/** SPEC 021, FR-006 et cas limites : statut public calculé dans l'ordre de data-model.md. */
class PublicStatusTests {

    private static MembershipCard card() {
        return MembershipCard.issue(
                new MembershipCard.Holder(UUID.randomUUID(), 42, "Aminata Sow", "STUDENT"),
                2026,
                "K7QF3M9PX2TA",
                UUID.randomUUID(),
                Instant.parse("2026-10-01T10:00:00Z"));
    }

    @Test
    void validUntilLastSecondOfAugustThenExpired() {
        var card = card();
        assertThat(card.getValidUntil()).isEqualTo(Instant.parse("2027-08-31T23:59:59Z"));
        assertThat(PublicStatus.of(card, Instant.parse("2027-08-31T23:59:00Z"))).isEqualTo(PublicStatus.VALID);
        assertThat(PublicStatus.of(card, Instant.parse("2027-09-01T00:00:00Z"))).isEqualTo(PublicStatus.EXPIRED);
    }

    @Test
    void revokedAndReplacedWinOverExpiry() {
        var revoked = card();
        revoked.revoke(RevocationReason.LOST, UUID.randomUUID(), Instant.parse("2026-11-01T00:00:00Z"));
        assertThat(PublicStatus.of(revoked, Instant.parse("2028-01-01T00:00:00Z")))
                .isEqualTo(PublicStatus.REVOKED);
        var replaced = card();
        replaced.replaceBy(UUID.randomUUID(), UUID.randomUUID(), Instant.parse("2026-11-01T00:00:00Z"));
        assertThat(PublicStatus.of(replaced, Instant.parse("2026-12-01T00:00:00Z")))
                .isEqualTo(PublicStatus.REPLACED);
        assertThat(PublicStatus.of(null, Instant.now())).isEqualTo(PublicStatus.NOT_FOUND);
    }

    @Test
    void memberNumberIsDisplayedWithFourDigitsAtLeast() {
        assertThat(MemberNumbers.format(42)).isEqualTo("CJD-0042");
        assertThat(MemberNumbers.format(12345)).isEqualTo("CJD-12345");
    }
}
