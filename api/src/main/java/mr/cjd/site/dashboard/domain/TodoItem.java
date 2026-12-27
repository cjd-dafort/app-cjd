package mr.cjd.site.dashboard.domain;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;
import java.util.UUID;

/**
 * Élément « À faire » (SPEC 011, FR-001, FR-007) : calculé à la lecture, jamais stocké. {@code itemId} est donné
 * quand l'élément est seul et a son propre écran ; le front en déduit le lien (research R-03).
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record TodoItem(
        Type type, String kind, int count, List<String> titles, UUID itemId, Long amount, String period) {

    public enum Type {
        NEW_MESSAGES,
        MISSING_ARABIC,
        DRAFTS,
        SETTINGS_TO_COMPLETE,
        FIGURES_TO_CONFIRM,
        EXPENSES_TO_VALIDATE,
        REJECTED_EXPENSES,
        LATE_DUES,
        MONTH_TO_CLOSE,
        DUES_TO_REMIND,
        CARDS_TO_GENERATE,
        DONATION_NUMBERS
    }

    /** Titres montrés en détail : les trois premiers. */
    static final int TITLES_SHOWN = 3;

    static TodoItem count(Type type, int count) {
        return new TodoItem(type, null, count, List.of(), null, null, null);
    }
}
