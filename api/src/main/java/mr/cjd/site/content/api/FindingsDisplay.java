package mr.cjd.site.content.api;

import java.util.List;

/**
 * Constat à afficher sur le site, dans la langue demandée. {@code title} et {@code explanation} vides sont {@code null} :
 * le site affiche un repère, jamais le texte de l'autre langue (constitution V). Les chiffres et résultats sans libellé
 * dans cette langue sont omis (FR-014), dans l'ordre publié.
 *
 * @param preview vrai uniquement pour la version de travail servie avec un jeton d'aperçu valide
 */
public record FindingsDisplay(
        String title,
        String explanation,
        List<KeyFigureDisplay> keyFigures,
        List<ExamResultDisplay> examResults,
        boolean preview) {

    /** Chiffre de départ : valeur telle que saisie (« 14 % ») et libellé. */
    public record KeyFigureDisplay(String value, String label) {}

    /** Résultat : admis, total, libellé ; {@code toConfirm} → affiché entre crochets, sans animation (FR-007). */
    public record ExamResultDisplay(int admitted, int total, String label, boolean toConfirm) {}
}
