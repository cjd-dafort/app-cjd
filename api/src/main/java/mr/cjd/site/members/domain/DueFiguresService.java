package mr.cjd.site.members.domain;

import java.util.List;
import mr.cjd.site.members.api.DueFigures;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Délègue à {@link DueService#overview} et n'en garde que les compteurs et les totaux (aucune ligne nominative). */
@Service
class DueFiguresService implements DueFigures {

    private static final List<DueStatus> ORDER = List.of(
            DueStatus.UP_TO_DATE, DueStatus.PARTIAL, DueStatus.LATE, DueStatus.EXEMPT, DueStatus.UNKNOWN_AMOUNT);

    private final DueService dues;

    DueFiguresService(DueService dues) {
        this.dues = dues;
    }

    @Override
    @Transactional(readOnly = true)
    public Summary summary(int fiscalYear) {
        var overview = dues.overview(fiscalYear, null);
        var counts = ORDER.stream()
                .map(s -> new StatusCount(
                        s.name(), DueService.label(s), overview.counts().getOrDefault(s, 0L)))
                .toList();
        return new Summary(
                overview.fiscalYear(),
                overview.amountKnown(),
                counts,
                overview.collected(),
                overview.expectedToDate(),
                overview.expected(),
                overview.remainingDue(),
                overview.memberCount());
    }
}
