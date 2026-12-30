package mr.cjd.site.messages.domain;

/** Onglet de la liste : « Non lus » (jamais ouverts), « À traiter » (lus) ou « Traités » ; absent = tous. */
public enum MessageFilter {
    UNREAD,
    TO_HANDLE,
    HANDLED
}
