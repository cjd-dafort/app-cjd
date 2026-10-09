package mr.cjd.site.medias.domaine;

import java.time.Instant;
import java.util.List;
import mr.cjd.site.commun.ErreurApi;
import mr.cjd.site.medias.api.UsageMedia;
import org.springframework.http.HttpStatus;

/** Refus propres aux médias, avec les libellés français affichés au bureau (data-model.md « Règles de validation »). */
public final class ErreursMedias {

    private ErreursMedias() {}

    public static ErreurApi typeNonAccepte() {
        return new ErreurApi(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "Format non accepté",
                "Ce fichier n'est pas une image acceptée (JPEG, PNG, WebP).");
    }

    public static ErreurApi heic() {
        return new ErreurApi(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "Format non accepté",
                "Les photos HEIC doivent être converties en JPEG avant l'envoi.");
    }

    public static ErreurApi svgReserveAuxLogos() {
        return new ErreurApi(
                HttpStatus.UNPROCESSABLE_CONTENT, "Format non accepté", "Le format SVG est réservé aux logos.");
    }

    public static ErreurApi svgNonAutorise() {
        return new ErreurApi(
                HttpStatus.UNPROCESSABLE_CONTENT, "SVG refusé", "Ce SVG contient des éléments non autorisés.");
    }

    public static ErreurApi svgTropLourd() {
        return new ErreurApi(
                HttpStatus.UNPROCESSABLE_CONTENT, "SVG trop lourd", "Ce SVG est trop lourd (500 Ko au maximum).");
    }

    public static ErreurApi serveurSurcharge() {
        return new ErreurApi(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Serveur trop chargé",
                "Le serveur est trop chargé pour traiter cette image. Réessayez dans un instant.",
                10L,
                java.util.List.of());
    }

    public static ErreurApi imageIllisible() {
        return new ErreurApi(
                HttpStatus.UNPROCESSABLE_CONTENT, "Image illisible", "Ce fichier n'est pas une image lisible.");
    }

    public static ErreurApi imageTropGrande(long pixelsMax) {
        return new ErreurApi(
                HttpStatus.UNPROCESSABLE_CONTENT,
                "Image trop grande",
                "L'image est trop grande (" + (pixelsMax / 1_000_000) + " millions de pixels au maximum).");
    }

    public static ErreurApi accesReserveAuxAdministrateurs() {
        return new ErreurApi(HttpStatus.FORBIDDEN, "Accès refusé", "Accès réservé aux administrateurs.");
    }

    public static ErreurApi introuvable() {
        return new ErreurApi(HttpStatus.NOT_FOUND, "Média introuvable", "Ce média n'existe pas.");
    }

    /** 409 : le média est encore utilisé ; le corps liste les contenus concernés. */
    public static ErreurApi utilise(List<UsageMedia> usages) {
        return new ErreurApi(
                        HttpStatus.CONFLICT,
                        "Média utilisé",
                        "Cette photo est encore utilisée par : "
                                + String.join(
                                        ", ",
                                        usages.stream().map(UsageMedia::libelle).toList())
                                + ".")
                .avec("usages", usages);
    }

    /** 409 : le média a été modifié par quelqu'un d'autre entre-temps. */
    public static ErreurApi modificationConcurrente(String modifiePar, Instant modifieLe) {
        return new ErreurApi(
                        HttpStatus.CONFLICT,
                        "Modification concurrente",
                        "Ce média a été modifié entre-temps. Rechargez-le avant de continuer.")
                .avec("modifiePar", modifiePar)
                .avec("modifieLe", modifieLe);
    }
}
