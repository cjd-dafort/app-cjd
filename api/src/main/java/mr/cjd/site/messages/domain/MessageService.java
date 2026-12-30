package mr.cjd.site.messages.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.listing.ListExport;
import mr.cjd.site.messages.api.MessagesApi;
import mr.cjd.site.messages.infra.MessageCsvWriter;
import mr.cjd.site.messages.infra.MessageQueries;
import mr.cjd.site.messages.infra.MessageRepository;
import mr.cjd.site.settings.api.SettingsApi;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Messagerie (SPEC 009) : réception depuis le site (anti-spam, doublons, enregistrement), traitement par l'équipe
 * (lecture, statut, note), suppression, export et purge. Aucun contenu de message dans les journaux ni dans le journal
 * d'activité (R-05).
 */
@Service
public class MessageService implements MessagesApi {

    static final String TYPE = "MESSAGE";
    private static final Duration ERASE_AFTER = Duration.ofHours(1);
    private static final Logger LOG = LoggerFactory.getLogger(MessageService.class);

    private final MessageRepository messages;
    private final MessageQueries queries;
    private final SubmissionLimiter limiter;
    private final SettingsApi settings;
    private final UserNames names;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final Duration duplicateWindow;
    private final int retentionMonths;

    MessageService(
            MessageRepository messages,
            MessageQueries queries,
            SubmissionLimiter limiter,
            SettingsApi settings,
            UserNames names,
            ApplicationEventPublisher events,
            Clock clock,
            @Value("${cjd.messages.duplicate-window}") Duration duplicateWindow,
            @Value("${cjd.messages.retention-months}") int retentionMonths) {
        this.messages = messages;
        this.queries = queries;
        this.limiter = limiter;
        this.settings = settings;
        this.names = names;
        this.events = events;
        this.clock = clock;
        this.duplicateWindow = duplicateWindow;
        this.retentionMonths = retentionMonths;
    }

    /**
     * Reçoit un envoi du formulaire public. Tout envoi qui arrive compte dans la limite par IP (R-04). Un champ piège
     * rempli, une limite atteinte ou un doublon ne créent rien : l'appelant répond comme pour un succès. Une saisie
     * invalide lève une 422 par champ.
     */
    @Transactional
    public void receive(MessageValidation.Raw raw, String trap, String ip) {
        if (!limiter.tryAcquire(ip)) {
            LOG.warn("Message refusé : limite d'envois atteinte (IP {})", Anonymity.truncate(ip));
            return;
        }
        if (trap != null && !trap.isBlank()) {
            LOG.warn("Message refusé : champ piège rempli (IP {})", Anonymity.truncate(ip));
            return;
        }
        var input = MessageValidation.clean(raw);
        var now = now();
        if (messages.existsByContactAndTextAndReceivedAtAfterAndDeletedAtIsNull(
                input.contact(), input.text(), now.minus(duplicateWindow))) {
            LOG.info("Message ignoré : doublon d'un envoi récent");
            return;
        }
        var message = Message.received(
                input,
                settings.messagesRecipient().isPresent(),
                now,
                MessageValidation.searchText(input.name(), input.text()));
        messages.save(message);
        events.publishEvent(new MessageReceived(message.getId()));
    }

    @Transactional(readOnly = true)
    public MessagePage list(MessageSearch search, int page, int size) {
        return queries.list(search, Math.max(page, 0), Math.min(Math.max(size, 1), 50));
    }

    @Transactional(readOnly = true)
    public List<UUID> ids(MessageSearch search) {
        return queries.ids(search);
    }

    /** Détail d'un message ; la première ouverture le fait passer de « Nouveau » à « Lu ». */
    @Transactional
    public Message open(UUID id) {
        var message = find(id);
        message.open(now());
        return message;
    }

    /**
     * Change le statut (si {@code handled} est renseigné) et/ou la note (si {@code noteGiven}) : dernière écriture
     * gagne (R-14) ; « traité » est idempotent.
     */
    @Transactional
    public Message patch(UUID id, Boolean handled, boolean noteGiven, String note, UUID actor) {
        var message = find(id);
        var when = now();
        if (handled != null) {
            boolean changed = handled ? message.markHandled(actor, when) : message.unmarkHandled();
            if (changed) {
                events.publishEvent(new ActivityPerformed(
                                actor,
                                handled ? "message.handled" : "message.unhandled",
                                TYPE,
                                id.toString(),
                                handled ? "Message marqué comme traité" : "Traitement du message annulé",
                                when)
                        .withDetail(received(message)));
            }
        }
        if (noteGiven) {
            message.editNote(MessageValidation.note(note), actor, when);
            events.publishEvent(new ActivityPerformed(
                            actor, "message.note", TYPE, id.toString(), "Note interne d'un message modifiée", when)
                    .withDetail(received(message)));
        }
        return message;
    }

    /** Un changement de statut demandé, ou le statut d'avant de chaque message changé (pour annuler). */
    public record StatusChange(UUID id, MessageStatus status) {}

    /**
     * Statut de plusieurs messages (SPEC 034) : les disparus et ceux qui ont déjà ce statut sont ignorés. Renvoie le
     * statut d'avant de chaque message changé.
     */
    @Transactional
    public List<StatusChange> changeStatus(List<StatusChange> wanted, UUID actor) {
        bounded(wanted);
        var when = now();
        var previous = new ArrayList<StatusChange>();
        for (var change : wanted) {
            var message = messages.findByIdAndDeletedAtIsNull(change.id()).orElse(null);
            if (message == null) {
                continue;
            }
            var before = message.getStatus();
            boolean changed = switch (change.status()) {
                case HANDLED -> message.markHandled(actor, when);
                case READ -> message.unmarkHandled() || message.open(when);
                case NEW -> message.unread();
            };
            if (changed) {
                previous.add(new StatusChange(change.id(), before));
                boolean handled = change.status() == MessageStatus.HANDLED;
                if (handled || before == MessageStatus.HANDLED) {
                    publish(
                            actor,
                            handled ? "message.handled" : "message.unhandled",
                            handled ? "Message marqué comme traité" : "Traitement du message annulé",
                            message,
                            when);
                }
            }
        }
        return previous;
    }

    @Transactional
    public void delete(UUID id, UUID actor) {
        delete(find(id), actor, now());
    }

    /** Supprime ceux qui existent encore ; renvoie leurs identifiants. */
    @Transactional
    public List<UUID> deleteAll(List<UUID> ids, UUID actor) {
        bounded(ids);
        var when = now();
        var deleted = new ArrayList<UUID>();
        for (var id : ids) {
            messages.findByIdAndDeletedAtIsNull(id).ifPresent(message -> {
                delete(message, actor, when);
                deleted.add(id);
            });
        }
        return deleted;
    }

    /** Annule des suppressions tant que les messages n'ont pas été effacés. */
    @Transactional
    public List<UUID> restoreAll(List<UUID> ids, UUID actor) {
        bounded(ids);
        var when = now();
        var restored = new ArrayList<UUID>();
        for (var message : messages.findAllById(ids)) {
            if (message.isDeleted()) {
                message.restore();
                publish(actor, "message.restored", "Message restauré", message, when);
                restored.add(message.getId());
            }
        }
        if (restored.isEmpty()) {
            throw new ApiError(
                    HttpStatus.NOT_FOUND, "Message introuvable", "La suppression ne peut plus être annulée.");
        }
        return restored;
    }

    private void delete(Message message, UUID actor, Instant when) {
        message.delete(actor, when);
        publish(actor, "message.deleted", "Message supprimé", message, when);
    }

    private void publish(UUID actor, String action, String label, Message message, Instant when) {
        events.publishEvent(
                new ActivityPerformed(actor, action, TYPE, message.getId().toString(), label, when)
                        .withDetail(received(message)));
    }

    private static void bounded(List<?> items) {
        if (items == null
                || items.size() > ListExport.MAX_ROWS
                || items.stream().anyMatch(Objects::isNull)) {
            throw new ApiError(HttpStatus.BAD_REQUEST, "Sélection invalide", "La sélection n'est pas valide.");
        }
    }

    /** Efface définitivement les messages supprimés depuis plus d'une heure (FR-006). */
    @Transactional
    public int erase() {
        return messages.eraseDeletedBefore(now().minus(ERASE_AFTER));
    }

    /** Un message se désigne par sa date : rien sur l'expéditeur ni le contenu (SPEC 011.1, FR-005). */
    private static String received(Message message) {
        return "Message reçu le " + ActivityChange.moment(message.getReceivedAt());
    }

    private static String count(int messages) {
        return messages + (messages > 1 ? " messages" : " message");
    }

    private static String label(MessageFilter filter) {
        return switch (filter) {
            case null -> "tous";
            case UNREAD -> "non lus";
            case TO_HANDLE -> "à traiter";
            case HANDLED -> "traités";
        };
    }

    /** CSV des messages du filtre courant ; l'export est journalisé (acteur, filtre, nombre de lignes). */
    @Transactional
    public byte[] export(MessageSearch search, UUID actor) {
        var rows = queries.export(search);
        var filter = search.status();
        events.publishEvent(new ActivityPerformed(
                        actor,
                        "messages.exported",
                        TYPE,
                        null,
                        "Export CSV : " + rows.size() + " message(s), filtre " + (filter == null ? "tous" : filter),
                        now())
                .withDetail(count(rows.size()) + " · " + label(filter)));
        return MessageCsvWriter.write(rows);
    }

    /** Supprime les messages traités depuis plus de la durée de conservation (R-07) ; événement système. */
    @Transactional
    public int purge() {
        var limit = now().atZone(clock.getZone()).minusMonths(retentionMonths).toInstant();
        int count = messages.deleteHandledBefore(limit);
        if (count > 0) {
            LOG.info("Purge : {} message(s) traité(s) supprimé(s)", count);
            events.publishEvent(new ActivityPerformed(
                            null,
                            "messages.purged",
                            TYPE,
                            null,
                            "Purge automatique : " + count + " message(s) supprimé(s)",
                            now())
                    .withDetail(count(count)));
        }
        return count;
    }

    @Override
    @Transactional(readOnly = true)
    public int unreadCount() {
        return (int) messages.countByStatusAndDeletedAtIsNull(MessageStatus.NEW);
    }

    @Override
    @Transactional(readOnly = true)
    public List<RecentMessage> recent(int limit) {
        return queries.recent(limit).stream()
                .map(row -> new RecentMessage(
                        row.id(), row.name(), excerpt(row.text()), row.receivedAt(), row.status() == MessageStatus.NEW))
                .toList();
    }

    /** Longueur de l'aperçu d'un message sur le tableau de bord. */
    static final int EXCERPT_LENGTH = 140;

    /** Texte sur une ligne, coupé à {@link #EXCERPT_LENGTH} caractères avec une ellipse. */
    static String excerpt(String text) {
        var flat = text == null ? "" : text.strip().replaceAll("\\s+", " ");
        if (flat.length() <= EXCERPT_LENGTH) {
            return flat;
        }
        int cut = EXCERPT_LENGTH;
        if (Character.isHighSurrogate(flat.charAt(cut - 1))) {
            cut--;
        }
        return flat.substring(0, cut).stripTrailing() + "…";
    }

    /** Adresse de réception des copies, ou vide si elle n'est pas renseignée. */
    public Optional<String> recipient() {
        return settings.messagesRecipient();
    }

    /** Noms d'affichage (jamais d'adresse e-mail) de ceux qui ont traité ou annoté. */
    public Map<UUID, String> authors(List<UUID> ids) {
        return ids.isEmpty() ? Map.of() : names.names(ids);
    }

    private Message find(UUID id) {
        return messages.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(
                        () -> new ApiError(HttpStatus.NOT_FOUND, "Message introuvable", "Ce message n'existe plus."));
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }
}
