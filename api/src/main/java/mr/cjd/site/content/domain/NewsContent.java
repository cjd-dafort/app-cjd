package mr.cjd.site.content.domain;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;

/**
 * Contenu d'une actualité : instantané de la version de travail (colonne {@code draft jsonb}) ou reflet de la version
 * publiée. Le texte est du Markdown restreint (FR-004), jamais du HTML.
 */
public record NewsContent(
        UUID coverId, LocalDate displayDate, BilingualText title, BilingualText summary, BilingualText body) {

    public NewsContent {
        title = orEmpty(title);
        summary = orEmpty(summary);
        body = orEmpty(body);
    }

    /** Vrai si le titre, le résumé et le texte arabes sont tous renseignés (FR-006). */
    public boolean arabicComplete() {
        return title.ar() != null && summary.ar() != null && body.ar() != null;
    }

    /** Noms des champs arabes vides parmi {@code title}, {@code summary}, {@code body}. */
    public List<String> emptyArFields() {
        var empty = new ArrayList<String>();
        if (title.ar() == null) {
            empty.add("title");
        }
        if (summary.ar() == null) {
            empty.add("summary");
        }
        if (body.ar() == null) {
            empty.add("body");
        }
        return empty;
    }

    private static BilingualText orEmpty(BilingualText text) {
        return text == null ? BilingualText.EMPTY : text;
    }
}
