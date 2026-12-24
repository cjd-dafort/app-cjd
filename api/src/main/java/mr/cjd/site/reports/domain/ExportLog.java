package mr.cjd.site.reports.domain;

import java.time.Clock;
import java.util.UUID;
import mr.cjd.site.common.ActivityPerformed;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/**
 * Inscrit chaque export des rapports au journal d'activité (FR-010, US5.3) : qui, quoi, quel exercice ou quelle
 * subvention, quand. À appeler dans une transaction : le journal s'écrit avant le commit.
 */
@Component
class ExportLog {

    private final ApplicationEventPublisher events;
    private final Clock clock;

    ExportLog(ApplicationEventPublisher events, Clock clock) {
        this.events = events;
        this.clock = clock;
    }

    void exported(UUID actor, String type, String contentId, String label, String detail) {
        events.publishEvent(new ActivityPerformed(actor, "report.exported", type, contentId, label, clock.instant())
                .withDetail(detail));
    }
}
