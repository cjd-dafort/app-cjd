package mr.cjd.site.content.domain;

import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.common.BilingualText;

/**
 * Contenu du constat : instantané complet de la version de travail (colonne {@code draft jsonb}) ou reflet de la version
 * publiée. Une clé absente du JSON, ou {@code null}, est un champ vide ; une liste absente est vide (data-model.md).
 * L'ordre des listes est l'ordre d'affichage.
 */
public record FindingsContent(
        BilingualText title, BilingualText explanation, List<KeyFigure> keyFigures, List<ExamResult> examResults) {

    public static final FindingsContent EMPTY = new FindingsContent(null, null, null, null);

    public FindingsContent {
        title = title == null ? BilingualText.EMPTY : title;
        explanation = explanation == null ? BilingualText.EMPTY : explanation;
        keyFigures = keyFigures == null ? List.of() : List.copyOf(keyFigures);
        examResults = examResults == null ? List.of() : List.copyOf(examResults);
    }

    /** Vrai si rien n'est renseigné : ni texte, ni chiffre, ni résultat. */
    public boolean empty() {
        return title.empty() && explanation.empty() && keyFigures.isEmpty() && examResults.isEmpty();
    }

    /**
     * Champs dont le français est renseigné mais l'arabe vide (avertissement de publication, FR-012) : {@code title},
     * {@code explanation}, {@code keyFigures[0].label}, {@code examResults[2].label}.
     */
    public List<String> emptyArFields() {
        var empty = new ArrayList<String>();
        addIfArMissing(empty, "title", title);
        addIfArMissing(empty, "explanation", explanation);
        for (int i = 0; i < keyFigures.size(); i++) {
            addIfArMissing(
                    empty, "keyFigures[" + i + "].label", keyFigures.get(i).label());
        }
        for (int i = 0; i < examResults.size(); i++) {
            addIfArMissing(
                    empty, "examResults[" + i + "].label", examResults.get(i).label());
        }
        return empty;
    }

    /** Nombre de résultats dont le nombre d'admis est à confirmer (FR-007, FR-009). */
    public int toConfirmCount() {
        return (int) examResults.stream().filter(ExamResult::toConfirm).count();
    }

    private static void addIfArMissing(List<String> fields, String field, BilingualText text) {
        if (text.fr() != null && text.ar() == null) {
            fields.add(field);
        }
    }
}
