package mr.cjd.site.content.domain;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;

/**
 * Contenu d'une action : instantané de la version de travail (colonne {@code draft jsonb}) ou reflet de la version
 * publiée. Une clé absente ou {@code null} est un champ vide ; une liste absente est vide (data-model.md).
 */
public record ActionContent(
        UUID photoId,
        LocalDate date,
        Integer schoolYear,
        BilingualText place,
        BilingualText title,
        BilingualText description,
        BilingualText shortNote,
        boolean featured,
        List<ActionResult> results) {

    public ActionContent {
        place = orEmpty(place);
        title = orEmpty(title);
        description = orEmpty(description);
        shortNote = orEmpty(shortNote);
        results = results == null ? List.of() : List.copyOf(results);
    }

    /** Le même contenu, mis en avant ou non. */
    public ActionContent withFeatured(boolean value) {
        return new ActionContent(photoId, date, schoolYear, place, title, description, shortNote, value, results);
    }

    /** Le même contenu avec d'autres chiffres. */
    public ActionContent withResults(List<ActionResult> values) {
        return new ActionContent(photoId, date, schoolYear, place, title, description, shortNote, featured, values);
    }

    /**
     * Version arabe publiable (SPEC 006.3, FR-006) : un titre arabe, et une description arabe si la française existe.
     * Sinon l'action est masquée sur le site arabe. Un lieu, une mention ou un libellé vide n'est pas affiché.
     */
    public boolean arPublishable() {
        return title.ar() != null && !missingAr(description);
    }

    /** Complétude de l'arabe : {@code filled} champs arabes renseignés sur {@code total} champs français renseignés. */
    public record Completeness(int filled, int total) {}

    /** Les quatre champs textuels comptés pour la complétude (FR-011), avec leur nom d'API et leur libellé. */
    public enum TextField {
        TITLE("title", "Titre"),
        PLACE("place", "Lieu"),
        DESCRIPTION("description", "Description"),
        SHORT_NOTE("shortNote", "Mention courte");

        private final String apiName;
        private final String label;

        TextField(String apiName, String label) {
            this.apiName = apiName;
            this.label = label;
        }

        public String apiName() {
            return apiName;
        }

        public String label() {
            return label;
        }
    }

    public BilingualText text(TextField field) {
        return switch (field) {
            case TITLE -> title;
            case PLACE -> place;
            case DESCRIPTION -> description;
            case SHORT_NOTE -> shortNote;
        };
    }

    /** « 3 / 4 champs » : parmi les champs textuels dont le français est rempli, ceux dont l'arabe l'est aussi. */
    public Completeness arCompleteness() {
        int total = 0;
        int filled = 0;
        for (var field : TextField.values()) {
            var text = text(field);
            if (text.fr() != null) {
                total++;
                if (text.ar() != null) {
                    filled++;
                }
            }
        }
        return new Completeness(filled, total);
    }

    /**
     * Chemins des champs dont le français est rempli et l'arabe vide : {@code title}, {@code description},
     * {@code results[1].label}… (avertissement de publication, FR-012).
     */
    public List<String> emptyArFields() {
        var empty = new ArrayList<String>();
        for (var field : TextField.values()) {
            if (missingAr(text(field))) {
                empty.add(field.apiName());
            }
        }
        for (int i = 0; i < results.size(); i++) {
            if (missingAr(results.get(i).label())) {
                empty.add("results[" + i + "].label");
            }
        }
        return empty;
    }

    /** Libellé lisible d'un chemin de {@link #emptyArFields()} (« Description », « Chiffre 2 »). */
    public static String labelOf(String path) {
        for (var field : TextField.values()) {
            if (field.apiName().equals(path)) {
                return field.label();
            }
        }
        if (path.startsWith("results[")) {
            return "Chiffre " + (Integer.parseInt(path.substring(8, path.indexOf(']'))) + 1);
        }
        return path;
    }

    private static boolean missingAr(BilingualText text) {
        return text.fr() != null && text.ar() == null;
    }

    private static BilingualText orEmpty(BilingualText text) {
        return text == null ? BilingualText.EMPTY : text;
    }
}
