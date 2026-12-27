package mr.cjd.site.cards.domain;

import java.util.stream.Collectors;
import mr.cjd.site.cards.api.CardTodoApi;
import mr.cjd.site.cards.infra.MembershipCardRepository;
import mr.cjd.site.members.api.MemberDirectory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CardTodoService implements CardTodoApi {

    private final MembershipCardRepository cards;
    private final MemberDirectory members;

    CardTodoService(MembershipCardRepository cards, MemberDirectory members) {
        this.cards = cards;
        this.members = members;
    }

    @Override
    @Transactional(readOnly = true)
    public int toGenerate() {
        var holders = cards.findByFiscalYearOrderByPrintedNameAsc(members.currentFiscalYear()).stream()
                .filter(c -> c.getStatus() == CardStatus.ACTIVE)
                .map(MembershipCard::getMemberId)
                .collect(Collectors.toSet());
        return (int) members.currentDueStatuses().entrySet().stream()
                .filter(e -> e.getValue().equals("UP_TO_DATE") || e.getValue().equals("EXEMPT"))
                .filter(e -> !holders.contains(e.getKey()))
                .count();
    }
}
