package mr.cjd.site.content.domain;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.AttributeOverrides;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Embedded;
import mr.cjd.site.common.BilingualText;

/**
 * Résultat chiffré d'une action (« 11 admis sur 34 »). Ligne de {@code action_result} pour la version publiée, élément
 * de {@code draft.results} pour la version de travail. {@code admitted} et {@code total} restent {@code null} tant
 * qu'ils ne sont pas saisis : la validation le signale (data-model.md).
 */
@Embeddable
public record ActionResult(
        @Column(name = "admitted") Integer admitted,
        @Column(name = "total") Integer total,

        @Embedded
        @AttributeOverrides({
            @AttributeOverride(name = "fr", column = @Column(name = "label_fr")),
            @AttributeOverride(name = "ar", column = @Column(name = "label_ar"))
        })
        BilingualText label) {

    public ActionResult {
        label = label == null ? BilingualText.EMPTY : label;
    }
}
