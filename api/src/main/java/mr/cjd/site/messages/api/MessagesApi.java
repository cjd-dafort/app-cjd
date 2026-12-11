package mr.cjd.site.messages.api;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Ce que les autres modules (tableau de bord, coque du backoffice) lisent de la messagerie. */
public interface MessagesApi {

    /** Aperçu d'un message pour le tableau de bord (SPEC 011, FR-002) : le texte est tronqué. */
    record RecentMessage(UUID id, String name, String excerpt, Instant receivedAt, boolean unread) {}

    /** Nombre de messages « Nouveau » (jamais ouverts). */
    int unreadCount();

    /** Les derniers messages reçus, du plus récent au plus ancien. */
    List<RecentMessage> recent(int limit);
}
