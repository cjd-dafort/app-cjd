package mr.cjd.site.content.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.AttributeOverrides;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Embedded;
import mr.cjd.site.common.BilingualText;

/**
 * Chiffre affiché sur la carte d'une action (SPEC 006.3) : une valeur courte écrite telle quelle (« 11 / 34 »,
 * « 57 ») et son libellé. Ligne de {@code action_result} pour la version publiée, élément de {@code draft.results}
 * pour la version de travail.
 */
@Embeddable
public record ActionResult(
        @Column(name = "value") String value,

        @Embedded
        @AttributeOverrides({
            @AttributeOverride(name = "fr", column = @Column(name = "label_fr")),
            @AttributeOverride(name = "ar", column = @Column(name = "label_ar"))
        })
        BilingualText label) {

    public ActionResult {
        label = label == null ? BilingualText.EMPTY : label;
    }

    /**
     * Lecture du JSON. Les brouillons et l'historique écrits avant la SPEC 006.3 portent {@code admitted} et
     * {@code total} : leur valeur est celle que le site affichait (R-03).
     */
    @JsonCreator
    public static ActionResult read(
            @JsonProperty("value") String value,
            @JsonProperty("admitted") Integer admitted,
            @JsonProperty("total") Integer total,
            @JsonProperty("label") BilingualText label) {
        if (value == null && total != null && admitted != null) {
            return new ActionResult(admitted.equals(total) ? String.valueOf(total) : admitted + " / " + total, label);
        }
        return new ActionResult(value, label);
    }
}
