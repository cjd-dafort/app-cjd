package mr.cjd.site.content.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import mr.cjd.site.common.BilingualText;

/**
 * Ce qui a changé entre deux contenus d'action (SPEC 006.2, R-04). Le résultat est structuré ; les phrases françaises
 * (« Texte arabe du titre ajouté ») sont composées par le backoffice.
 */
public final class RevisionChanges {

    /** Nature d'un changement : champ rempli, modifié ou vidé. */
    public enum Kind {
        ADDED,
        MODIFIED,
        REMOVED
    }

    /**
     * Un changement. {@code language} vaut {@code "fr"} ou {@code "ar"} pour les textes, {@code null} sinon ;
     * {@code count} n'est renseigné que pour les résultats (nombre de résultats concernés).
     */
    public record Change(String field, String language, Kind kind, Integer count) {}

    private RevisionChanges() {}

    /** Différences de {@code now} par rapport à {@code before}, dans l'ordre d'affichage des champs. */
    public static List<Change> between(ActionContent before, ActionContent now) {
        var changes = new ArrayList<Change>();
        scalar(changes, "photo", before.photoId(), now.photoId());
        scalar(changes, "date", before.date(), now.date());
        scalar(changes, "schoolYear", before.schoolYear(), now.schoolYear());
        text(changes, "place", before.place(), now.place());
        text(changes, "title", before.title(), now.title());
        text(changes, "description", before.description(), now.description());
        text(changes, "shortNote", before.shortNote(), now.shortNote());
        if (before.featured() != now.featured()) {
            changes.add(new Change("featured", null, now.featured() ? Kind.ADDED : Kind.REMOVED, null));
        }
        results(changes, before.results(), now.results());
        return List.copyOf(changes);
    }

    private static void text(List<Change> changes, String field, BilingualText before, BilingualText now) {
        scalar(changes, field, "fr", before.fr(), now.fr());
        scalar(changes, field, "ar", before.ar(), now.ar());
    }

    private static void scalar(List<Change> changes, String field, Object before, Object now) {
        scalar(changes, field, null, before, now);
    }

    private static void scalar(List<Change> changes, String field, String language, Object before, Object now) {
        if (Objects.equals(before, now)) {
            return;
        }
        var kind = before == null ? Kind.ADDED : now == null ? Kind.REMOVED : Kind.MODIFIED;
        changes.add(new Change(field, language, kind, null));
    }

    private static void results(List<Change> changes, List<ActionResult> before, List<ActionResult> now) {
        int common = Math.min(before.size(), now.size());
        int modified = 0;
        for (int i = 0; i < common; i++) {
            if (!before.get(i).equals(now.get(i))) {
                modified++;
            }
        }
        if (now.size() > before.size()) {
            changes.add(new Change("results", null, Kind.ADDED, now.size() - before.size()));
        }
        if (before.size() > now.size()) {
            changes.add(new Change("results", null, Kind.REMOVED, before.size() - now.size()));
        }
        if (modified > 0) {
            changes.add(new Change("results", null, Kind.MODIFIED, modified));
        }
    }
}
