package mr.cjd.site.content.domain;

import java.time.Clock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Publication programmée (FR-003, research.md R1) : chaque minute, à la seconde 0, les actualités dont l'heure est
 * arrivée passent en ligne. Une seule instance d'API (spec technique) : pas de verrou distribué.
 */
@Component
class NewsPublisher {

    private static final Logger LOG = LoggerFactory.getLogger(NewsPublisher.class);

    private final NewsService service;
    private final Clock clock;

    NewsPublisher(NewsService service, Clock clock) {
        this.service = service;
        this.clock = clock;
    }

    @Scheduled(cron = "0 * * * * *", zone = "Africa/Nouakchott")
    void run() {
        try {
            int count = service.publishDue(clock.instant());
            if (count > 0) {
                LOG.info("{} actualité(s) programmée(s) publiée(s)", count);
            }
        } catch (RuntimeException e) {
            LOG.error("Publication programmée des actualités impossible, reprise à la minute suivante", e);
        }
    }
}
