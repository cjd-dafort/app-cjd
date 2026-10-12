package mr.cjd.site.messages.web.dto;

import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.messages.domain.ContactType;
import mr.cjd.site.messages.domain.CopyStatus;
import mr.cjd.site.messages.domain.MessageStatus;
import mr.cjd.site.messages.domain.Profile;

/** Détail d'un message pour l'équipe (jamais exposé au public). */
public record MessageView(
        UUID id,
        String name,
        String contact,
        ContactType contactType,
        Profile profile,
        String text,
        Language language,
        MessageStatus status,
        Instant receivedAt,
        String handledBy,
        Instant handledAt,
        String note,
        String noteUpdatedBy,
        Instant noteUpdatedAt,
        CopyStatus copyStatus) {}
