package mr.cjd.site.messages.infra;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import mr.cjd.site.messages.domain.MessageCopyService;
import mr.cjd.site.messages.domain.MessageReceived;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Lance la première copie e-mail après la validation de la transaction, hors du fil de la requête : l'envoi ne retarde
 * ni n'empêche jamais l'enregistrement du message (R-06). Les relances sont reprises par {@link MessageJobs}.
 */
@Component
class MessageCopyDispatcher {

    private final MessageCopyService copies;
    private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();

    MessageCopyDispatcher(MessageCopyService copies) {
        this.copies = copies;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void onReceived(MessageReceived event) {
        executor.execute(() -> copies.attempt(event.id()));
    }
}
