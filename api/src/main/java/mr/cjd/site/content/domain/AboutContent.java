package mr.cjd.site.content.domain;

import java.util.List;

/** Saisie du bloc « Qui sommes-nous » déjà nettoyée et validée (voir {@link AboutValidation}). */
public record AboutContent(
        String titleFr,
        String titleAr,
        String presentationFr,
        String presentationAr,
        String visionFr,
        String visionAr,
        String actionAreaFr,
        String actionAreaAr,
        List<Mission> missions) {

    public record Mission(String labelFr, String labelAr) {}
}
