package mr.cjd.site.messages.web.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import tools.jackson.databind.JsonNode;

/**
 * Changement de statut et/ou de note. {@code note} est un nœud JSON pour distinguer « absent » (ne pas toucher) de
 * « null » (effacer la note).
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record MessagePatch(Boolean handled, JsonNode note) {

    public boolean noteGiven() {
        return note != null;
    }

    public String noteText() {
        return note == null || note.isNull() ? null : note.asString();
    }
}
