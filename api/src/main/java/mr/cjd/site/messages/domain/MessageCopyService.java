package mr.cjd.site.messages.domain;

import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.messages.infra.MessageMailer;
import mr.cjd.site.messages.infra.MessageRepository;
import mr.cjd.site.settings.api.SettingsApi;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Copie e-mail des messages (R-06) : un envoi, puis trois relances après 1, 5 et 15 minutes ; ensuite « échec
 * définitif », visible dans le backoffice. L'enregistrement du message n'est jamais remis en cause. L'envoi se fait hors
 * transaction (une connexion à la base n'attend pas le serveur d'e-mail). Aucun contenu ni adresse dans les journaux.
 */
@Service
public class MessageCopyService {

    private static final Logger LOG = LoggerFactory.getLogger(MessageCopyService.class);

    private final MessageRepository messages;
    private final MessageMailer mailer;
    private final SettingsApi settings;
    private final TransactionTemplate transaction;
    private final Clock clock;
    private final List<Duration> retries;

    MessageCopyService(
            MessageRepository messages,
            MessageMailer mailer,
            SettingsApi settings,
            TransactionTemplate transaction,
            Clock clock,
            @Value("${cjd.messages.copy-retries}") List<Duration> retries) {
        this.messages = messages;
        this.mailer = mailer;
        this.settings = settings;
        this.transaction = transaction;
        this.clock = clock;
        this.retries = retries;
    }

    /** Relance toutes les copies dont l'heure est venue (appelé chaque minute). */
    public void attemptDue() {
        var due = transaction.execute(status -> messages.dueCopies(CopyStatus.PENDING, clock.instant()));
        if (due != null) {
            due.forEach(this::attempt);
        }
    }

    /** Un essai d'envoi pour ce message ; sans effet s'il n'est plus « à envoyer » ou si son heure n'est pas venue. */
    public void attempt(UUID id) {
        var recipient = settings.messagesRecipient();
        var snapshot = transaction.execute(status -> messages.findById(id)
                .filter(m -> m.getCopyStatus() == CopyStatus.PENDING && !m.isDeleted())
                .filter(m -> !m.getCopyNextAttemptAt().isAfter(clock.instant()))
                .map(m -> new MessageMailer.Mail(
                        m.getId(),
                        m.getName(),
                        m.getContact(),
                        m.getContactType(),
                        m.getProfile(),
                        m.getText(),
                        m.getLanguage(),
                        m.getReceivedAt()))
                .orElse(null));
        if (snapshot == null) {
            return;
        }
        if (recipient.isEmpty()) {
            update(id, Message::copySkipped);
            return;
        }
        try {
            mailer.send(snapshot, recipient.get(), associationName(snapshot.language()));
            update(id, Message::copySent);
        } catch (Exception e) {
            // Le message des exceptions de messagerie contient souvent le destinataire : seul le type est consigné.
            LOG.error(
                    "Échec d'envoi de la copie d'un message ({}) : {}",
                    id,
                    e.getClass().getSimpleName());
            update(id, message -> message.copyFailed(nextAttempt(message.getCopyAttempts())));
        }
    }

    private java.time.Instant nextAttempt(int attemptsDone) {
        // attemptsDone = essais déjà comptés avant celui-ci : 0 → relance après retries[0], etc.
        return attemptsDone < retries.size() ? clock.instant().plus(retries.get(attemptsDone)) : null;
    }

    private void update(UUID id, java.util.function.Consumer<Message> change) {
        transaction.executeWithoutResult(status -> messages.findById(id).ifPresent(change));
    }

    private String associationName(Language language) {
        var value = settings.publicItem(language).settings().get("name");
        return value == null || value.value() == null ? "C.J.D." : value.value();
    }
}
