package mr.cjd.site.messages.api;

/** Ce que les autres modules (tableau de bord, coque du backoffice) lisent de la messagerie. */
public interface MessagesApi {

    /** Nombre de messages « Nouveau » (jamais ouverts). */
    int unreadCount();
}
