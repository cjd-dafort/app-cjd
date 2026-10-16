package mr.cjd.site.content.infra;

import java.util.function.Supplier;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.ActionsDisplay;
import mr.cjd.site.content.domain.ActionsChanged;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Cache en mémoire des actions en ligne, une entrée par langue (R-08). Vidé <strong>après</strong> la validation de la
 * transaction qui change le site (publication, dépublication, suppression, ordre) ; les aperçus n'y passent jamais.
 */
@Component
public class ActionsCache {

    static final String NAME = "actions-public";

    private final CacheManager manager;

    ActionsCache(CacheManager manager) {
        this.manager = manager;
    }

    public ActionsDisplay read(Language language, Supplier<ActionsDisplay> loader) {
        return cache().get(language.code(), loader::get);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void clear(ActionsChanged event) {
        cache().clear();
    }

    private Cache cache() {
        return manager.getCache(NAME);
    }
}
