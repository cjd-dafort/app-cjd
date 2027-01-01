package mr.cjd.site.cards.web;

import java.time.Clock;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.cards.domain.CardService;
import mr.cjd.site.cards.domain.CardStatus;
import mr.cjd.site.cards.infra.QrCode;
import mr.cjd.site.cards.web.dto.CardDtos.CardDto;
import mr.cjd.site.cards.web.dto.CardDtos.EligibilityDto;
import mr.cjd.site.cards.web.dto.CardDtos.MemberCardDto;
import mr.cjd.site.cards.web.dto.CardDtos.MemberDto;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Carte d'un membre (US1) : panneau et génération ; ADMIN et TREASURER. */
@RestController
@RequestMapping("/api/admin/members/{memberId}")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class MemberCardController {

    private final CardService cards;
    private final Clock clock;

    MemberCardController(CardService cards, Clock clock) {
        this.cards = cards;
        this.clock = clock;
    }

    @GetMapping("/card")
    MemberCardDto read(@PathVariable UUID memberId) {
        var view = cards.memberCard(memberId);
        var now = clock.instant();
        var active = view.activeCard() == null
                ? null
                : CardDto.of(view.activeCard(), now, view.dueAlert(), cards.verificationUrl(view.activeCard()));
        var revokers = cards.revokerNames(view.history());
        // Une carte révoquée garde son QR et son code sur l'aperçu (planches de la carte).
        var previewed = view.activeCard() != null
                ? view.activeCard()
                : view.history().stream()
                        .filter(c -> c.getStatus() == CardStatus.REVOKED
                                && c.getFiscalYear() == view.eligibility().fiscalYear())
                        .findFirst()
                        .orElse(null);
        return new MemberCardDto(
                MemberDto.of(view.member()),
                EligibilityDto.of(view.eligibility()),
                active,
                previewed == null ? null : QrCode.svg(cards.verificationUrl(previewed)),
                cards.clubView(),
                view.history().stream()
                        .map(c -> c.getStatus() == CardStatus.REVOKED
                                ? CardDto.of(c, now, false)
                                        .revokedBy(revokers.get(c.getRevokedBy()), c.getVerificationCode())
                                : CardDto.of(c, now, false))
                        .toList());
    }

    @PostMapping("/cards")
    @ResponseStatus(HttpStatus.CREATED)
    CardDto generate(@PathVariable UUID memberId, @AuthenticationPrincipal CurrentUser actor) {
        var card = cards.generate(memberId, actor.id());
        return CardDto.of(card, clock.instant(), false, cards.verificationUrl(card));
    }
}
