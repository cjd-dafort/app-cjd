package mr.cjd.site.messages.domain;

import jakarta.persistence.Column;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.common.Language;

/** Un message envoyé par un visiteur depuis le formulaire de contact (SPEC 009). */
@jakarta.persistence.Entity
// Seules les colonnes changées sont écrites : une écriture concurrente ne ressuscite pas un message supprimé.
@org.hibernate.annotations.DynamicUpdate
@Table(name = "message")
public class Message {

    @Id
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String contact;

    @Enumerated(EnumType.STRING)
    @Column(name = "contact_type", nullable = false)
    private ContactType contactType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Profile profile;

    @Column(nullable = false)
    private String text;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Language language;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MessageStatus status;

    @Column(name = "internal_note")
    private String internalNote;

    @Column(name = "note_updated_by")
    private UUID noteUpdatedBy;

    @Column(name = "note_updated_at")
    private Instant noteUpdatedAt;

    @Column(name = "received_at", nullable = false)
    private Instant receivedAt;

    @Column(name = "read_at")
    private Instant readAt;

    @Column(name = "handled_by")
    private UUID handledBy;

    @Column(name = "handled_at")
    private Instant handledAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "copy_status", nullable = false)
    private CopyStatus copyStatus;

    @Column(name = "copy_attempts", nullable = false)
    private short copyAttempts;

    @Column(name = "copy_next_attempt_at")
    private Instant copyNextAttemptAt;

    @Column(name = "search_text", nullable = false)
    private String searchText;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "deleted_by")
    private UUID deletedBy;

    protected Message() {}

    /** Nouveau message : « Nouveau », copie « à envoyer » ou « non tentée » si aucune adresse de réception. */
    public static Message received(
            MessageValidation.Clean input, boolean recipientConfigured, Instant when, String searchText) {
        var message = new Message();
        message.id = UUID.randomUUID();
        message.name = input.name();
        message.contact = input.contact();
        message.contactType = input.contactType();
        message.profile = input.profile();
        message.text = input.text();
        message.language = input.language();
        message.status = MessageStatus.NEW;
        message.receivedAt = when;
        message.searchText = searchText;
        message.copyAttempts = 0;
        if (recipientConfigured) {
            message.copyStatus = CopyStatus.PENDING;
            message.copyNextAttemptAt = when;
        } else {
            message.copyStatus = CopyStatus.SKIPPED;
        }
        return message;
    }

    /** Première ouverture : « Nouveau » devient « Lu ». Sans effet sinon. */
    public boolean open(Instant when) {
        if (status != MessageStatus.NEW) {
            return false;
        }
        status = MessageStatus.READ;
        readAt = when;
        return true;
    }

    /** « Traité » est idempotent : l'auteur et l'heure ne changent que si le statut change vraiment. */
    public boolean markHandled(UUID actor, Instant when) {
        if (status == MessageStatus.HANDLED) {
            return false;
        }
        if (readAt == null) {
            readAt = when;
        }
        status = MessageStatus.HANDLED;
        handledBy = actor;
        handledAt = when;
        return true;
    }

    /** Annulation du traitement : retour à « Lu », la durée de conservation repart de zéro (R-07). */
    public boolean unmarkHandled() {
        if (status != MessageStatus.HANDLED) {
            return false;
        }
        status = MessageStatus.READ;
        handledBy = null;
        handledAt = null;
        return true;
    }

    /** Suppression annulable (SPEC 034, FR-006) : le message disparaît, puis la tâche horaire l'efface. */
    public void delete(UUID actor, Instant when) {
        deletedAt = when;
        deletedBy = actor;
    }

    public void restore() {
        deletedAt = null;
        deletedBy = null;
    }

    public boolean isDeleted() {
        return deletedAt != null;
    }

    /** Retour à « Non lu » : seulement pour annuler un changement de statut groupé. */
    public boolean unread() {
        if (status == MessageStatus.NEW) {
            return false;
        }
        status = MessageStatus.NEW;
        readAt = null;
        handledBy = null;
        handledAt = null;
        return true;
    }

    /** Dernière écriture gagne (R-14) ; l'auteur et l'heure de la dernière modification sont gardés. */
    public void editNote(String note, UUID actor, Instant when) {
        this.internalNote = note;
        this.noteUpdatedBy = actor;
        this.noteUpdatedAt = when;
    }

    /** L'adresse de réception a disparu des paramètres avant l'envoi : copie non tentée (FR-017). */
    public void copySkipped() {
        copyStatus = CopyStatus.SKIPPED;
        copyNextAttemptAt = null;
    }

    public Instant getCopyNextAttemptAt() {
        return copyNextAttemptAt;
    }

    public void copySent() {
        copyStatus = CopyStatus.SENT;
        copyNextAttemptAt = null;
    }

    /** Échec d'un essai : relance au délai donné, ou échec définitif quand les essais sont épuisés. */
    public void copyFailed(Instant nextAttempt) {
        copyAttempts++;
        if (nextAttempt == null) {
            copyStatus = CopyStatus.FAILED;
            copyNextAttemptAt = null;
        } else {
            copyNextAttemptAt = nextAttempt;
        }
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getContact() {
        return contact;
    }

    public ContactType getContactType() {
        return contactType;
    }

    public Profile getProfile() {
        return profile;
    }

    public String getText() {
        return text;
    }

    public Language getLanguage() {
        return language;
    }

    public MessageStatus getStatus() {
        return status;
    }

    public String getInternalNote() {
        return internalNote;
    }

    public UUID getNoteUpdatedBy() {
        return noteUpdatedBy;
    }

    public Instant getNoteUpdatedAt() {
        return noteUpdatedAt;
    }

    public Instant getReceivedAt() {
        return receivedAt;
    }

    public UUID getHandledBy() {
        return handledBy;
    }

    public Instant getHandledAt() {
        return handledAt;
    }

    public CopyStatus getCopyStatus() {
        return copyStatus;
    }

    public short getCopyAttempts() {
        return copyAttempts;
    }
}
