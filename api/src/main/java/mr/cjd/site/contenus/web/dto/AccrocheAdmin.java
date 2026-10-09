package mr.cjd.site.contenus.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.commun.StatutPublication;
import mr.cjd.site.commun.TexteBilingue;

/** L'accroche telle que l'éditeur la voit (contracts/accroche-api.yaml). Jamais l'entité. */
public record AccrocheAdmin(
        int version,
        StatutPublication statut,
        Travail travail,
        UUID photoPublieeId,
        String modifiePar,
        Instant modifieLe,
        String publiePar,
        Instant publieLe,
        List<String> champsArVides,
        Completude completudeAr) {

    /** Version de travail effective (brouillon, sinon version publiée). */
    public record Travail(
            TexteBilingue titre,
            TexteBilingue motValeur,
            TexteBilingue intro,
            TexteBilingue bouton1,
            TexteBilingue bouton2,
            UUID photoId) {}

    public record Completude(int remplis, int total) {}
}
