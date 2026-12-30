package mr.cjd.site.messages.web.dto;

import java.util.List;
import mr.cjd.site.messages.domain.MessageService.StatusChange;

/** Statuts voulus, message par message. */
public record StatusRequest(List<StatusChange> items) {

    /** {@code null} si une ligne est incomplète : le service refuse alors la demande. */
    public List<StatusChange> changes() {
        return items == null || items.stream().anyMatch(i -> i == null || i.id() == null || i.status() == null)
                ? null
                : items;
    }
}
