package mr.cjd.site.media.domain;

/**
 * Modification demandée par un {@code PATCH} : seuls les champs « présents » changent ; une valeur {@code null}
 * présente vide le champ (descriptions) ou rétablit le recadrage centré. {@code version} est celle lue avec le média :
 * elle sert au verrou optimiste (409 si quelqu'un d'autre est passé entre-temps). {@code featuredCrop} : cadrage
 * « mise en avant » 16:9 d'une photo d'action (SPEC 003.1).
 */
public record MediaModification(
        int version,
        boolean withCrop,
        Crop crop,
        boolean withFeaturedCrop,
        Crop featuredCrop,
        boolean withAltFr,
        String altFr,
        boolean withAltAr,
        String altAr) {

    /** Longueur maximale d'une description (data-model.md, contrat OpenAPI). */
    public static final int DESCRIPTION_MAX = 300;

    /** Modification sans cadrage de mise en avant (forme d'avant la SPEC 003.1). */
    public MediaModification(
            int version,
            boolean withCrop,
            Crop crop,
            boolean withAltFr,
            String altFr,
            boolean withAltAr,
            String altAr) {
        this(version, withCrop, crop, false, null, withAltFr, altFr, withAltAr, altAr);
    }
}
