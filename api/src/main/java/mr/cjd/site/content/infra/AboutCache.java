package mr.cjd.site.content.infra;

import java.util.function.Supplier;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.AboutDisplay;
import mr.cjd.site.content.domain.AboutChanged;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Cache en mémoire du bloc « Qui sommes-nous », une entrée par langue (R-03). Vidé <strong>après</strong> la validation
 * de la transaction d'enregistrement : une lecture concurrente ne remet pas l'ancienne version en cache.
 */
@Component
public class AboutCache {

    static final String NAME = "about-public";

    private final CacheManager manager;

    AboutCache(CacheManager manager) {
        this.manager = manager;
    }

    public AboutDisplay read(Language language, Supplier<AboutDisplay> loader) {
        return manager.getCache(NAME).get(language.code(), loader::get);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void clear(AboutChanged event) {
        manager.getCache(NAME).clear();
    }
}
