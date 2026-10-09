package mr.cjd.site.medias.domaine;

/**
 * Modification demandée par un {@code PATCH} : seuls les champs « présents » changent ; une valeur {@code null}
 * présente vide le champ (descriptions) ou rétablit le recadrage centré. {@code version} est celle lue avec le média :
 * elle sert au verrou optimiste (409 si quelqu'un d'autre est passé entre-temps).
 */
public record ModificationMedia(
        int version,
        boolean avecRecadrage,
        Recadrage recadrage,
        boolean avecAltFr,
        String altFr,
        boolean avecAltAr,
        String altAr) {

    /** Longueur maximale d'une description (data-model.md, contrat OpenAPI). */
    public static final int DESCRIPTION_MAX = 300;
}
