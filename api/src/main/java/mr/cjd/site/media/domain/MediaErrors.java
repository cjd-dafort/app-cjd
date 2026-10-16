package mr.cjd.site.media.domain;

import java.time.Instant;
import java.util.List;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.api.UsageMedia;
import org.springframework.http.HttpStatus;

/** Refus propres aux médias, avec les libellés français affichés au bureau (data-model.md « Règles de validation »). */
public final class MediaErrors {

    private MediaErrors() {}

    public static ApiError typeNotAccepted() {
        return new ApiError(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "Format non accepté",
                "Ce fichier n'est pas une image acceptée (JPEG, PNG, WebP).");
    }

    public static ApiError heic() {
        return new ApiError(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "Format non accepté",
                "Les photos HEIC doivent être converties en JPEG avant l'envoi.");
    }

    public static ApiError svgReservedToLogos() {
        return new ApiError(
                HttpStatus.UNPROCESSABLE_CONTENT, "Format non accepté", "Le format SVG est réservé aux logos.");
    }

    public static ApiError svgNotAllowed() {
        return new ApiError(
                HttpStatus.UNPROCESSABLE_CONTENT, "SVG refusé", "Ce SVG contient des éléments non autorisés.");
    }

    public static ApiError svgTooHeavy() {
        return new ApiError(
                HttpStatus.UNPROCESSABLE_CONTENT, "SVG trop lourd", "Ce SVG est trop lourd (500 Ko au maximum).");
    }

    public static ApiError serverOverride() {
        return new ApiError(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Serveur trop chargé",
                "Le serveur est trop chargé pour traiter cette image. Réessayez dans un instant.",
                10L,
                java.util.List.of());
    }

    public static ApiError imageUnreadable() {
        return new ApiError(
                HttpStatus.UNPROCESSABLE_CONTENT, "Image illisible", "Ce fichier n'est pas une image lisible.");
    }

    public static ApiError imageTooLarge(long pixelsMax) {
        return new ApiError(
                HttpStatus.UNPROCESSABLE_CONTENT,
                "Image trop grande",
                "L'image est trop grande (" + (pixelsMax / 1_000_000) + " millions de pixels au maximum).");
    }

    public static ApiError accessReservedToAdmins() {
        return new ApiError(HttpStatus.FORBIDDEN, "Accès refusé", "Accès réservé aux administrateurs.");
    }

    public static ApiError notFound() {
        return new ApiError(HttpStatus.NOT_FOUND, "Média introuvable", "Ce média n'existe pas.");
    }

    /** 409 : le média est encore utilisé ; le corps liste les contenus concernés. */
    public static ApiError used(List<UsageMedia> usages) {
        return new ApiError(
                        HttpStatus.CONFLICT,
                        "Média utilisé",
                        "Cette photo est encore utilisée par : "
                                + String.join(
                                        ", ",
                                        usages.stream().map(UsageMedia::label).toList())
                                + ".")
                .with("usages", usages);
    }

    /** 409 : le média a été modifié par quelqu'un d'autre entre-temps. */
    public static ApiError concurrentModification(String updatedBy, Instant updatedAt) {
        return new ApiError(
                        HttpStatus.CONFLICT,
                        "Modification concurrente",
                        "Ce média a été modifié entre-temps. Rechargez-le avant de continuer.")
                .with("updatedBy", updatedBy)
                .with("updatedAt", updatedAt);
    }
}
