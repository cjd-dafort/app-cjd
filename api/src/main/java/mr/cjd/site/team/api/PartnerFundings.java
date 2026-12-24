package mr.cjd.site.team.api;

import java.util.List;
import java.util.UUID;

/**
 * Ce qu'un autre module finance avec l'appui d'un partenaire (SPEC 007.2). Implémentée par les rapports : {@code team}
 * ne dépend pas d'eux (pas de cycle entre modules).
 */
public interface PartnerFundings {

    /** Intitulés des subventions rattachées au partenaire ; jamais de montant. */
    List<String> grantTitles(UUID partnerId);
}
