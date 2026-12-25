package mr.cjd.site.dashboard.infra;

import java.time.Clock;
import java.time.Period;
import java.time.ZoneId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Conservation du journal (SPEC 011, FR-003, research R-06) : 24 mois pour l'activité courante ; l'activité financière
 * est gardée plus longtemps ({@code cjd.audit-log.finance-retention}, 10 ans par défaut : {@code [À CONFIRMER]} par le
 * bureau).
 */
@Component
public class AuditLogRetention {

    private static final Logger LOG = LoggerFactory.getLogger(AuditLogRetention.class);
    private static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");

    private final AuditLogQueries queries;
    private final Clock clock;
    private final Period general;
    private final Period finance;

    AuditLogRetention(
            AuditLogQueries queries,
            Clock clock,
            @Value("${cjd.audit-log.retention:P24M}") Period general,
            @Value("${cjd.audit-log.finance-retention:P10Y}") Period finance) {
        this.queries = queries;
        this.clock = clock;
        this.general = general;
        this.finance = finance;
    }

    /** Durées appliquées, rappelées à l'écran du journal (SPEC 011.1, FR-014). */
    public long generalMonths() {
        return general.toTotalMonths();
    }

    public long financeMonths() {
        return finance.toTotalMonths();
    }

    @Scheduled(cron = "0 45 3 * * *", zone = "Africa/Nouakchott")
    @Transactional
    public int purge() {
        var now = clock.instant().atZone(ZONE);
        int deleted =
                queries.purge(now.minus(general).toInstant(), now.minus(finance).toInstant());
        if (deleted > 0) {
            LOG.info("Journal d'activité : {} entrée(s) au-delà de la durée de conservation supprimée(s)", deleted);
        }
        return deleted;
    }
}
