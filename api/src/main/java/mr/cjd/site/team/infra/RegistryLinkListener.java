package mr.cjd.site.team.infra;

import mr.cjd.site.members.api.MemberAnonymized;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Droit à l'effacement (SPEC 007.1, FR-007) : une fiche anonymisée n'est plus reliée au bureau, dans la même
 * transaction. Le membre du bureau, lui, ne change pas.
 */
@Component
class RegistryLinkListener {

    private final BoardMemberRepository members;

    RegistryLinkListener(BoardMemberRepository members) {
        this.members = members;
    }

    @EventListener
    void on(MemberAnonymized event) {
        members.unlinkRegistryMember(event.memberId());
    }
}
