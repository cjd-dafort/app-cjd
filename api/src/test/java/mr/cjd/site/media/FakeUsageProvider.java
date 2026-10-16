package mr.cjd.site.media;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.media.api.MediaUsageProvider;
import mr.cjd.site.media.api.UsageMedia;
import org.springframework.stereotype.Component;

/**
 * Fournisseur d'usage de **test** : fait comme si un contenu (action, membre…) utilisait un média, tant qu'aucun module
 * de contenu n'existe. Présent dans tous les contextes de test, vide par défaut : les tests qui en ont besoin
 * déclarent un usage avec {@link #declare} et le retirent avec {@link #reset}.
 */
@Component
public class FakeUsageProvider implements MediaUsageProvider {

    private final Map<UUID, List<UsageMedia>> usages = new HashMap<>();

    public synchronized void declare(UUID mediaId, UsageMedia usage) {
        usages.computeIfAbsent(mediaId, id -> new ArrayList<>()).add(usage);
    }

    public synchronized void remove(UUID mediaId) {
        usages.remove(mediaId);
    }

    public synchronized void reset() {
        usages.clear();
    }

    @Override
    public synchronized List<UsageMedia> usagesDe(UUID mediaId) {
        return List.copyOf(usages.getOrDefault(mediaId, List.of()));
    }
}
