package mr.cjd.site.cards.domain;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Optional;
import mr.cjd.site.cards.infra.MembershipCardRepository;
import mr.cjd.site.members.api.MemberDirectory;
import net.coobird.thumbnailator.Thumbnails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Vérification publique d'une carte (US3, FR-005, FR-006, FR-009). Un code mal formé et un code inconnu reçoivent la
 * même réponse ; seule une carte valide montre ce qu'elle imprime, jamais un contact ni un montant.
 */
@Service
public class CardVerificationService {

    static final int PHOTO_SIZE = 256;

    private final MembershipCardRepository cards;
    private final MemberDirectory members;
    private final Clock clock;

    CardVerificationService(MembershipCardRepository cards, MemberDirectory members, Clock clock) {
        this.cards = cards;
        this.members = members;
        this.clock = clock;
    }

    /** Ce que la page publique montre d'une carte valide. */
    public record PublicCard(
            String printedName,
            String memberNumber,
            String category,
            Label categoryLabel,
            LocalDate validUntil,
            boolean hasPhoto) {}

    /** Libellé de catégorie dans les deux langues du site ; {@code null} sans catégorie. */
    public record Label(String fr, String ar) {}

    public record Verification(PublicStatus status, PublicCard card) {}

    /** Compte la vérification d'une carte trouvée (compteur et date, sans adresse IP). */
    @Transactional
    public Verification verify(String input) {
        var card = find(input).orElse(null);
        var now = clock.instant();
        var status = PublicStatus.of(card, now);
        if (card == null) {
            return new Verification(status, null);
        }
        cards.countVerification(card.getId(), now);
        if (status != PublicStatus.VALID) {
            return new Verification(status, null);
        }
        return new Verification(
                status,
                new PublicCard(
                        card.getPrintedName(),
                        card.memberNumberLabel(),
                        card.getCategory().isEmpty() ? null : card.getCategory(),
                        card.getCategory().isEmpty()
                                ? null
                                : new Label(
                                        CardService.categoryLabel(card.getCategory()),
                                        CardService.categoryLabelAr(card.getCategory())),
                        card.getValidUntil().atZone(MembershipCard.ZONE).toLocalDate(),
                        members.find(card.getMemberId()).map(m -> m.hasPhoto()).orElse(false)));
    }

    /** Photo réduite à 256 px, seulement pour une carte valide ; ne compte pas comme une vérification. */
    @Transactional(readOnly = true)
    public Optional<byte[]> photo(String input) {
        return find(input)
                .filter(card -> PublicStatus.of(card, clock.instant()) == PublicStatus.VALID)
                .flatMap(card -> members.photo(card.getMemberId()))
                .map(CardVerificationService::reduce);
    }

    private Optional<MembershipCard> find(String input) {
        return VerificationCode.normalize(input).flatMap(cards::findByVerificationCode);
    }

    private static byte[] reduce(byte[] jpeg) {
        try {
            var out = new ByteArrayOutputStream();
            Thumbnails.of(new ByteArrayInputStream(jpeg))
                    .size(PHOTO_SIZE, PHOTO_SIZE)
                    .outputFormat("jpg")
                    .outputQuality(0.85)
                    .toOutputStream(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Photo illisible", e);
        }
    }
}
