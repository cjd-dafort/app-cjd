package mr.cjd.site.content.domain;

import java.util.UUID;
import mr.cjd.site.common.BilingualText;

/**
 * Contenu de l'accroche : instantané complet de la version de travail (colonne {@code draft jsonb}) ou reflet de la
 * version publiée. Une clé absente du JSON, ou {@code null}, est un champ vide (data-model.md).
 */
public record HeroContent(
        BilingualText title,
        BilingualText highlightedWord,
        BilingualText intro,
        BilingualText button1,
        BilingualText button2,
        UUID photoId) {

    public static final HeroContent EMPTY = new HeroContent(null, null, null, null, null, null);

    public HeroContent {
        title = title == null ? BilingualText.EMPTY : title;
        highlightedWord = highlightedWord == null ? BilingualText.EMPTY : highlightedWord;
        intro = intro == null ? BilingualText.EMPTY : intro;
        button1 = button1 == null ? BilingualText.EMPTY : button1;
        button2 = button2 == null ? BilingualText.EMPTY : button2;
    }

    /** Vrai si rien n'est renseigné : ni texte, ni photo. */
    public boolean empty() {
        return title.empty()
                && highlightedWord.empty()
                && intro.empty()
                && button1.empty()
                && button2.empty()
                && photoId == null;
    }

    /** Complétude de l'arabe : {@code filled} champs arabes renseignés sur {@code total} champs français renseignés. */
    public record Completeness(int filled, int total) {}

    /** Champs dont le français est renseigné mais l'arabe vide (avertissement de publication, FR-009). */
    public java.util.List<HeroFields> emptyArFields() {
        var empty = new java.util.ArrayList<HeroFields>();
        for (var field : HeroFields.values()) {
            var text = text(field);
            if (text.fr() != null && text.ar() == null) {
                empty.add(field);
            }
        }
        return empty;
    }

    /** « 3 / 4 champs » : les champs arabes renseignés parmi ceux dont le français l'est (data-model.md). */
    public Completeness arCompleteness() {
        int total = 0;
        int filled = 0;
        for (var field : HeroFields.values()) {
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

    /** Le texte bilingue d'un champ du catalogue {@link HeroFields}. */
    public BilingualText text(HeroFields field) {
        return switch (field) {
            case TITLE -> title;
            case HIGHLIGHTED_WORD -> highlightedWord;
            case INTRO -> intro;
            case BUTTON1 -> button1;
            case BUTTON2 -> button2;
        };
    }
}
