package mr.cjd.site.content.infra;

import java.util.function.Supplier;
import mr.cjd.site.content.domain.NewsChanged;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Cache en mémoire de ce que le site affiche des actualités (listes et pages, par langue). Vidé <strong>après</strong>
 * la validation de la transaction qui change le site (publication, programmation arrivée, dépublication, suppression).
 */
@Component
public class NewsCache {

    static final String NAME = "news-public";

    private final CacheManager manager;

    NewsCache(CacheManager manager) {
        this.manager = manager;
    }

    @SuppressWarnings("unchecked")
    public <T> T read(String key, Supplier<T> loader) {
        return (T) cache().get(key, loader::get);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void clear(NewsChanged event) {
        cache().clear();
    }

    private Cache cache() {
        return manager.getCache(NAME);
    }
}
