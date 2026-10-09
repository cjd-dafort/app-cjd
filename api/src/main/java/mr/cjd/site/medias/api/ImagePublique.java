package mr.cjd.site.medias.api;

/**
 * Image prête à afficher sur le site : {@code src} de repli (JPEG médian), {@code srcset} par format, dimensions
 * intrinsèques, description dans la langue demandée. Jamais d'adresse d'original privé (R-04). Pour un SVG : {@code src}
 * seul, {@code srcset*} vides.
 *
 * @param altAbsente vrai si la description de la langue demandée est vide : le site affiche alors un repère, il
 *     n'invente rien (constitution, principe V)
 */
public record ImagePublique(
        String src, String srcsetWebp, String srcsetJpeg, int largeur, int hauteur, String alt, boolean altAbsente) {}
