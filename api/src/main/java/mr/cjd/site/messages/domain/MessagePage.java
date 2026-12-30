package mr.cjd.site.messages.domain;

import java.util.List;

/** Une page de la liste, avec les effectifs des filtres (comptés sur la recherche courante) et les alertes de copie. */
public record MessagePage(
        List<MessageRow> items,
        int page,
        int size,
        long total,
        long all,
        long unread,
        long toHandle,
        long handled,
        long copyFailures) {}
