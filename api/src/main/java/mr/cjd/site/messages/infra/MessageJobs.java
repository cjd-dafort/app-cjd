package mr.cjd.site.messages.infra;

import mr.cjd.site.messages.domain.MessageCopyService;
import mr.cjd.site.messages.domain.MessageService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Tâches planifiées : relances des copies e-mail (R-06) et purge des messages traités (R-07). Instance unique. */
@Component
class MessageJobs {

    private final MessageCopyService copies;
    private final MessageService messages;

    MessageJobs(MessageCopyService copies, MessageService messages) {
        this.copies = copies;
        this.messages = messages;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 30_000)
    void retryCopies() {
        copies.attemptDue();
    }

    @Scheduled(fixedDelay = 3_600_000, initialDelay = 60_000)
    void erase() {
        messages.erase();
    }

    @Scheduled(cron = "0 30 3 * * *", zone = "Africa/Nouakchott")
    void purge() {
        messages.purge();
    }
}
