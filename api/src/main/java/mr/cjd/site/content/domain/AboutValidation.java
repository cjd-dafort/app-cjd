package mr.cjd.site.content.domain;

import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.InputNormalizer;
import org.springframework.http.HttpStatus;

/**
 * Règles de saisie du bloc « Qui sommes-nous » (data-model.md) : texte brut, caractères de contrôle et d'inversion
 * refusés, longueurs bornées, huit missions au plus, libellé français de mission obligatoire. Toutes les erreurs sont
 * levées d'un coup (422) : rien n'est enregistré, chaque erreur désigne son champ.
 */
public final class AboutValidation {

    public static final int TITLE_MAX = 90;
    public static final int PRESENTATION_MAX = 400;
    public static final int VISION_MAX = 220;
    public static final int ACTION_AREA_MAX = 80;
    public static final int MISSION_MAX = 80;
    public static final int MISSIONS_COUNT_MAX = 8;

    public static final String FORBIDDEN = "Ce texte contient des caractères interdits";
    public static final String MISSION_REQUIRED = "Le libellé français de la mission est obligatoire";

    private AboutValidation() {}

    /** Saisie brute (non nettoyée), telle que reçue du backoffice. */
    public record Raw(
            String titleFr,
            String titleAr,
            String presentationFr,
            String presentationAr,
            String visionFr,
            String visionAr,
            String actionAreaFr,
            String actionAreaAr,
            List<RawMission> missions) {}

    public record RawMission(String labelFr, String labelAr) {}

    public static AboutContent clean(Raw raw) {
        var errors = new ArrayList<FieldError>();
        var missions = new ArrayList<AboutContent.Mission>();
        var rawMissions = raw.missions() == null ? List.<RawMission>of() : raw.missions();
        if (rawMissions.size() > MISSIONS_COUNT_MAX) {
            // Refus immédiat : on ne nettoie pas des milliers de libellés pour finir par tout refuser.
            throw invalid(List.of(new FieldError("missions", MISSIONS_COUNT_MAX + " missions au maximum")));
        }
        for (int i = 0; i < rawMissions.size(); i++) {
            var mission = rawMissions.get(i);
            var fr = text("missions[" + i + "].label.fr", mission.labelFr(), MISSION_MAX, errors);
            var ar = text("missions[" + i + "].label.ar", mission.labelAr(), MISSION_MAX, errors);
            if (fr == null && !hasError(errors, "missions[" + i + "].label.fr")) {
                errors.add(new FieldError("missions[" + i + "].label.fr", MISSION_REQUIRED));
            }
            missions.add(new AboutContent.Mission(fr, ar));
        }
        var content = new AboutContent(
                text("title.fr", raw.titleFr(), TITLE_MAX, errors),
                text("title.ar", raw.titleAr(), TITLE_MAX, errors),
                text("presentation.fr", raw.presentationFr(), PRESENTATION_MAX, errors),
                text("presentation.ar", raw.presentationAr(), PRESENTATION_MAX, errors),
                text("vision.fr", raw.visionFr(), VISION_MAX, errors),
                text("vision.ar", raw.visionAr(), VISION_MAX, errors),
                text("actionArea.fr", raw.actionAreaFr(), ACTION_AREA_MAX, errors),
                text("actionArea.ar", raw.actionAreaAr(), ACTION_AREA_MAX, errors),
                List.copyOf(missions));
        if (!errors.isEmpty()) {
            throw invalid(errors);
        }
        return content;
    }

    private static ApiError invalid(List<FieldError> errors) {
        return new ApiError(
                HttpStatus.UNPROCESSABLE_CONTENT,
                "Saisie invalide",
                "Certains champs sont invalides ; rien n'a été enregistré.",
                null,
                List.copyOf(errors));
    }

    private static boolean hasError(List<FieldError> errors, String field) {
        return errors.stream().anyMatch(e -> e.field().equals(field));
    }

    /** Texte nettoyé (NFC, espaces, vide → {@code null}) ; refuse les caractères interdits et les textes trop longs. */
    private static String text(String field, String raw, int max, List<FieldError> errors) {
        var result = InputNormalizer.normalize(raw);
        if (result.forbidden()) {
            errors.add(new FieldError(field, FORBIDDEN));
            return null;
        }
        if (InputNormalizer.length(result.value()) > max) {
            errors.add(new FieldError(field, max + " caractères au maximum"));
        }
        return result.value();
    }
}
