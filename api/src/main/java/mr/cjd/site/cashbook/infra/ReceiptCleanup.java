package mr.cjd.site.cashbook.infra;

import java.time.Duration;
import mr.cjd.site.cashbook.domain.TransactionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Chaque nuit, supprime les justificatifs envoyés mais jamais joints à une opération depuis plus de 24 h (R-05). */
@Component
class ReceiptCleanup {

    private static final Logger LOG = LoggerFactory.getLogger(ReceiptCleanup.class);
    static final Duration AGE = Duration.ofHours(24);

    private final TransactionService service;

    ReceiptCleanup(TransactionService service) {
        this.service = service;
    }

    @Scheduled(cron = "0 45 3 * * *", zone = "Africa/Nouakchott")
    void cleanEveryNight() {
        var removed = service.purgeUnattachedReceipts(AGE);
        if (removed > 0) {
            LOG.info("{} justificatif(s) non joint(s) supprimé(s)", removed);
        }
    }
}
