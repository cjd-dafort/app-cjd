package mr.cjd.site.messages.domain;

import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.common.Language;

/** Une ligne de la liste ou de l'export : lue directement en base, sans charger l'entité. */
public record MessageRow(
        UUID id,
        String name,
        String contact,
        ContactType contactType,
        Profile profile,
        String text,
        Language language,
        MessageStatus status,
        Instant receivedAt,
        Instant handledAt,
        CopyStatus copyStatus) {}
