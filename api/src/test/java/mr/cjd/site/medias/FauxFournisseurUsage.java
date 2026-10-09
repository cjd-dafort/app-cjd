package mr.cjd.site.medias;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.medias.api.FournisseurUsageMedias;
import mr.cjd.site.medias.api.UsageMedia;
import org.springframework.stereotype.Component;

/**
 * Fournisseur d'usage de **test** : fait comme si un contenu (action, membre…) utilisait un média, tant qu'aucun module
 * de contenu n'existe. Présent dans tous les contextes de test, vide par défaut : les tests qui en ont besoin
 * déclarent un usage avec {@link #declarer} et le retirent avec {@link #reinitialiser}.
 */
@Component
public class FauxFournisseurUsage implements FournisseurUsageMedias {

    private final Map<UUID, List<UsageMedia>> usages = new HashMap<>();

    public synchronized void declarer(UUID mediaId, UsageMedia usage) {
        usages.computeIfAbsent(mediaId, id -> new ArrayList<>()).add(usage);
    }

    public synchronized void retirer(UUID mediaId) {
        usages.remove(mediaId);
    }

    public synchronized void reinitialiser() {
        usages.clear();
    }

    @Override
    public synchronized List<UsageMedia> usagesDe(UUID mediaId) {
        return List.copyOf(usages.getOrDefault(mediaId, List.of()));
    }
}
