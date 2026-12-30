package mr.cjd.site.messages.web.dto;

import java.util.List;

/** Page de la liste, avec les effectifs des filtres et l'état de la copie e-mail (FR-017). */
public record MessageList(
        List<MessageSummary> items,
        int page,
        int size,
        long total,
        Counts counts,
        boolean recipientConfigured,
        String recipient,
        long copyFailures) {

    public record Counts(long all, long unread, long toHandle, long handled) {}
}
