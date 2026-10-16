package mr.cjd.site.content.infra;

import java.util.function.Supplier;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.FindingsDisplay;
import mr.cjd.site.content.domain.PublishedFindings;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Cache en mémoire du constat publié, une entrée par langue (R-11). Vidé <strong>après</strong> la validation de la
 * transaction de publication, pour qu'une lecture concurrente ne remette pas l'ancienne version en cache. Les aperçus ne
 * passent jamais par ce cache.
 */
@Component
public class FindingsCache {

    static final String NAME = "findings-public";

    private final CacheManager manager;

    FindingsCache(CacheManager manager) {
        this.manager = manager;
    }

    public FindingsDisplay read(Language language, Supplier<FindingsDisplay> loader) {
        return cache().get(language.code(), loader::get);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void clear(PublishedFindings event) {
        cache().clear();
    }

    private Cache cache() {
        return manager.getCache(NAME);
    }
}
