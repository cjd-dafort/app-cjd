package mr.cjd.site.content.infra;

import java.util.function.Supplier;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.HeroDisplay;
import mr.cjd.site.content.domain.PublishedHero;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Cache en mémoire de l'accroche publiée, une entrée par langue (R-09). Il est vidé <strong>après</strong> la validation
 * de la transaction de publication : une lecture concurrente ne peut pas remettre l'ancienne version en cache. Les
 * aperçus ne passent jamais par ce cache.
 */
@Component
public class HeroCache {

    static final String NAME = "hero-public";

    private final CacheManager manager;

    HeroCache(CacheManager manager) {
        this.manager = manager;
    }

    public HeroDisplay read(Language language, Supplier<HeroDisplay> loader) {
        return cache().get(language.code(), loader::get);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void clear(PublishedHero event) {
        cache().clear();
    }

    private Cache cache() {
        return manager.getCache(NAME);
    }
}
