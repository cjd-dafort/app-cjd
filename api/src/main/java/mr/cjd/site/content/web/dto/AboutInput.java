package mr.cjd.site.content.web.dto;

import jakarta.validation.constraints.NotNull;
import java.util.List;
import mr.cjd.site.content.domain.AboutValidation;

/** Saisie de « Qui sommes-nous » (contrat : contracts/about-api.yaml). Les missions sont envoyées en liste complète, dans l'ordre. */
public record AboutInput(
        @NotNull(message = "La version est obligatoire") Integer version,
        Text title,
        Text presentation,
        Text vision,
        Text actionArea,
        List<Mission> missions) {

    public record Text(String fr, String ar) {}

    public record Mission(Text label) {}

    public AboutValidation.Raw raw() {
        return new AboutValidation.Raw(
                fr(title),
                ar(title),
                fr(presentation),
                ar(presentation),
                fr(vision),
                ar(vision),
                fr(actionArea),
                ar(actionArea),
                missions == null
                        ? List.of()
                        : missions.stream()
                                .map(m -> new AboutValidation.RawMission(
                                        m == null ? null : fr(m.label()), m == null ? null : ar(m.label())))
                                .toList());
    }

    private static String fr(Text text) {
        return text == null ? null : text.fr();
    }

    private static String ar(Text text) {
        return text == null ? null : text.ar();
    }
}
