package mr.cjd.site.medias.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.medias.domaine.Recadrage;

/** Média tel que le voit le backoffice (contrats/medias-api.yaml). Jamais une adresse d'original privé. */
public record MediaAdmin(
        UUID id,
        String nomOrigine,
        String typeMime,
        String emplacement,
        String ratio,
        int largeur,
        int hauteur,
        int poids,
        Recadrage recadrage,
        int revision,
        List<VarianteAdmin> variantes,
        String apercu,
        String apercuComplet,
        String altFr,
        String altAr,
        boolean descriptionFrManquante,
        boolean descriptionArManquante,
        String televersePar,
        Instant televerseLe,
        int version) {

    /** Un fichier servi : dimensions, format, adresse publique relative et poids. */
    public record VarianteAdmin(int largeur, int hauteur, String format, String url, int poids) {}
}
