package mr.cjd.site.team.infra;

import java.util.function.Supplier;
import mr.cjd.site.team.domain.TeamChanged;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** Cache en mémoire de l'affichage public (R-12), une entrée par ressource et par langue ; vidé après validation. */
@Component
public class TeamCache {

    static final String NAME = "team-public";

    private final CacheManager manager;

    TeamCache(CacheManager manager) {
        this.manager = manager;
    }

    public <T> T read(String key, Supplier<T> loader) {
        return manager.getCache(NAME).get(key, loader::get);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void clear(TeamChanged event) {
        manager.getCache(NAME).clear();
    }
}
