package mr.cjd.site.media.api;

/**
 * Image prête à afficher sur le site : {@code src} de repli (JPEG médian), {@code srcset} par format, dimensions
 * intrinsèques, description dans la langue demandée. Jamais d'adresse d'original privé (R-04). Pour un SVG : {@code src}
 * seul, {@code srcset*} vides.
 *
 * @param altAbsente vrai si la description de la langue demandée est vide : le site affiche alors un repère, il
 *     n'invente rien (constitution, principe V)
 */
public record PublicImage(
        String src, String srcsetWebp, String srcsetJpeg, int width, int height, String alt, boolean missingAlt) {}
