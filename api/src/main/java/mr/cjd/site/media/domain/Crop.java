package mr.cjd.site.media.domain;

import java.util.List;
import mr.cjd.site.common.ApiError;
import org.springframework.http.HttpStatus;

/**
 * Zone visible d'une photo, en pixels de l'original redressé (R-08). {@code x} et {@code y} : coin haut-gauche ;
 * {@code l} et {@code h} : largeur et hauteur.
 */
public record Crop(int x, int y, int w, int h) {

    /** Largeur minimale d'une zone recadrée (R-08). */
    public static final int WIDTH_MIN = 32;

    /**
     * Vérifie que la zone est dans l'image, au ratio de l'emplacement (à ±1 px d'arrondi) et assez grande.
     *
     * @throws ApiError 422 avec une erreur sur le champ {@code crop}
     */
    public void validate(Slot slot, int imageWidth, int imageHeight) {
        if (x < 0 || y < 0 || w < WIDTH_MIN || h < 1) {
            throw refusal("La zone choisie est trop petite (au moins " + WIDTH_MIN + " px de large).");
        }
        if (x + w > imageWidth || y + h > imageHeight) {
            throw refusal("La zone choisie sort de l'image.");
        }
        double expectedHeight = (double) w * slot.heightRatio() / slot.widthRatio();
        if (Math.abs(h - expectedHeight) > 1.0) {
            throw refusal("La zone choisie doit respecter le format " + slot.ratio() + ".");
        }
    }

    /** Plus grande zone au ratio de l'emplacement, centrée dans l'image (recadrage par défaut, US3-4). */
    public static Crop center(Slot slot, int imageWidth, int imageHeight) {
        int rl = slot.widthRatio();
        int rh = slot.heightRatio();
        int w;
        int h;
        if ((long) imageWidth * rh >= (long) imageHeight * rl) { // image plus large que le ratio : pleine hauteur
            h = imageHeight;
            w = (int) Math.round((double) h * rl / rh);
        } else { // image plus haute que le ratio : pleine largeur
            w = imageWidth;
            h = (int) Math.round((double) w * rh / rl);
        }
        w = Math.min(w, imageWidth);
        h = Math.min(h, imageHeight);
        return new Crop((imageWidth - w) / 2, (imageHeight - h) / 2, w, h);
    }

    private static ApiError refusal(String message) {
        return new ApiError(
                HttpStatus.UNPROCESSABLE_CONTENT,
                "Recadrage invalide",
                message,
                null,
                List.of(new ApiError.FieldError("crop", message)));
    }
}
