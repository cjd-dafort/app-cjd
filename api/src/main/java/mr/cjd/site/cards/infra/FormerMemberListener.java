package mr.cjd.site.cards.infra;

import mr.cjd.site.cards.domain.CardService;
import mr.cjd.site.members.api.MemberAnonymized;
import mr.cjd.site.members.api.MemberBecameFormer;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Un membre qui passe « Ancien » (fiche modifiée ou anonymisation) perd sa carte active, dans la même transaction
 * (SPEC 021, FR-010 et US4-3) : si la révocation échoue, le changement de statut est annulé avec elle. Un membre
 * anonymisé perd aussi son nom sur ses cartes.
 */
@Component
class FormerMemberListener {

    private final CardService cards;

    FormerMemberListener(CardService cards) {
        this.cards = cards;
    }

    @EventListener
    void on(MemberBecameFormer event) {
        cards.revokeAllActive(event.memberId(), event.author());
    }

    /** Droit à l'effacement : le nom réel ne reste sur aucune carte du membre (liste, historique, sauvegardes). */
    @EventListener
    void on(MemberAnonymized event) {
        cards.anonymizeHolder(event.memberId(), event.anonymizedName());
    }
}
