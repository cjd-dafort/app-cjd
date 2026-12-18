package mr.cjd.site.media.domain;

import java.util.List;
import mr.cjd.site.common.ApiError;
import org.springframework.http.HttpStatus;

/**
 * Zone visible d'une photo, en pixels de l'original redressé (R-08). {@code x} et {@code y} : coin haut-gauche ;
 * {@code w} et {@code h} : largeur et hauteur.
 */
public record Crop(int x, int y, int w, int h) {

    /** Largeur minimale d'une zone recadrée (R-08). */
    public static final int WIDTH_MIN = 32;

    /**
     * Vérifie que la zone est dans l'image, au format principal de l'emplacement (à ±1 px d'arrondi) et assez grande.
     *
     * @throws ApiError 422 avec une erreur sur le champ {@code crop}
     */
    public void validate(Slot slot, int imageWidth, int imageHeight) {
        validate(slot.ratio(), "crop", imageWidth, imageHeight);
    }

    /**
     * Vérifie que la zone est dans l'image, au format donné (à ±1 px d'arrondi) et assez grande (SPEC 003.1 : le même
     * contrôle sert au cadrage « mise en avant », champ {@code featuredCrop}).
     *
     * @throws ApiError 422 avec une erreur sur le champ {@code field}
     */
    public void validate(Ratio ratio, String field, int imageWidth, int imageHeight) {
        if (x < 0 || y < 0 || w < WIDTH_MIN || h < 1) {
            throw refusal(field, "La zone choisie est trop petite (au moins " + WIDTH_MIN + " px de large).");
        }
        if (x > imageWidth - w || y > imageHeight - h) { // sans addition : pas de débordement d'entier
            throw refusal(field, "La zone choisie sort de l'image.");
        }
        if (!ratio.matches(w, h)) {
            throw refusal(field, "La zone choisie doit respecter le format " + ratio + ".");
        }
    }

    /** Plus grande zone au format principal de l'emplacement, centrée dans l'image (recadrage par défaut, US3-4). */
    public static Crop center(Slot slot, int imageWidth, int imageHeight) {
        return center(slot.ratio(), imageWidth, imageHeight);
    }

    /** Plus grande zone au format donné, centrée à l'intérieur de {@code outer} (SPEC 003.1, mise en avant par défaut). */
    public static Crop centerWithin(Ratio ratio, Crop outer) {
        var inner = center(ratio, outer.w(), outer.h());
        return new Crop(outer.x() + inner.x(), outer.y() + inner.y(), inner.w(), inner.h());
    }

    /** Plus grande zone au format donné, centrée dans l'image. */
    public static Crop center(Ratio ratio, int imageWidth, int imageHeight) {
        int rl = ratio.w();
        int rh = ratio.h();
        int w;
        int h;
        if ((long) imageWidth * rh >= (long) imageHeight * rl) { // image plus large que le format : pleine hauteur
            h = imageHeight;
            w = (int) Math.round((double) h * rl / rh);
        } else { // image plus haute que le format : pleine largeur
            w = imageWidth;
            h = (int) Math.round((double) w * rh / rl);
        }
        w = Math.min(w, imageWidth);
        h = Math.min(h, imageHeight);
        return new Crop((imageWidth - w) / 2, (imageHeight - h) / 2, w, h);
    }

    private static ApiError refusal(String field, String message) {
        return new ApiError(
                HttpStatus.UNPROCESSABLE_CONTENT,
                "Recadrage invalide",
                message,
                null,
                List.of(new ApiError.FieldError(field, message)));
    }
}
