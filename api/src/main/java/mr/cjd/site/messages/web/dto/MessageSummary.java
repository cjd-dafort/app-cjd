package mr.cjd.site.messages.web.dto;

import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.messages.domain.MessageStatus;
import mr.cjd.site.messages.domain.Profile;

/** Une ligne de la liste du backoffice. */
public record MessageSummary(
        UUID id, String name, Profile profile, MessageStatus status, Instant receivedAt, String preview) {}
