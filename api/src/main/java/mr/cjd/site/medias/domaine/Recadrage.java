package mr.cjd.site.medias.domaine;

import java.util.List;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.http.HttpStatus;

/**
 * Zone visible d'une photo, en pixels de l'original redressé (R-08). {@code x} et {@code y} : coin haut-gauche ;
 * {@code l} et {@code h} : largeur et hauteur.
 */
public record Recadrage(int x, int y, int l, int h) {

    /** Largeur minimale d'une zone recadrée (R-08). */
    public static final int LARGEUR_MIN = 32;

    /**
     * Vérifie que la zone est dans l'image, au ratio de l'emplacement (à ±1 px d'arrondi) et assez grande.
     *
     * @throws ErreurApi 422 avec une erreur sur le champ {@code recadrage}
     */
    public void valider(Emplacement emplacement, int largeurImage, int hauteurImage) {
        if (x < 0 || y < 0 || l < LARGEUR_MIN || h < 1) {
            throw refus("La zone choisie est trop petite (au moins " + LARGEUR_MIN + " px de large).");
        }
        if (x + l > largeurImage || y + h > hauteurImage) {
            throw refus("La zone choisie sort de l'image.");
        }
        double hauteurAttendue = (double) l * emplacement.ratioHauteur() / emplacement.ratioLargeur();
        if (Math.abs(h - hauteurAttendue) > 1.0) {
            throw refus("La zone choisie doit respecter le format " + emplacement.ratio() + ".");
        }
    }

    /** Plus grande zone au ratio de l'emplacement, centrée dans l'image (recadrage par défaut, US3-4). */
    public static Recadrage centre(Emplacement emplacement, int largeurImage, int hauteurImage) {
        int rl = emplacement.ratioLargeur();
        int rh = emplacement.ratioHauteur();
        int l;
        int h;
        if ((long) largeurImage * rh >= (long) hauteurImage * rl) { // image plus large que le ratio : pleine hauteur
            h = hauteurImage;
            l = (int) Math.round((double) h * rl / rh);
        } else { // image plus haute que le ratio : pleine largeur
            l = largeurImage;
            h = (int) Math.round((double) l * rh / rl);
        }
        l = Math.min(l, largeurImage);
        h = Math.min(h, hauteurImage);
        return new Recadrage((largeurImage - l) / 2, (hauteurImage - h) / 2, l, h);
    }

    private static ErreurApi refus(String message) {
        return new ErreurApi(
                HttpStatus.UNPROCESSABLE_CONTENT,
                "Recadrage invalide",
                message,
                null,
                List.of(new ErreurApi.ErreurChamp("recadrage", message)));
    }
}
