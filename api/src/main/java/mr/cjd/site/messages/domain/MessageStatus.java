package mr.cjd.site.messages.domain;

/** Statut d'un message : jamais ouvert, ouvert, ou traité (choix explicite et réversible). */
public enum MessageStatus {
    NEW,
    READ,
    HANDLED
}
