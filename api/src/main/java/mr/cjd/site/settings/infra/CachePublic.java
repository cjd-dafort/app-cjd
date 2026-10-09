package mr.cjd.site.settings.infra;

import java.util.function.Supplier;
import mr.cjd.site.common.Language;
import mr.cjd.site.settings.api.PublicSettings;
import mr.cjd.site.settings.domain.SettingsUpdated;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Cache en mémoire des paramètres publics, une entrée par langue (R-04). Il est vidé <strong>après</strong> la
 * validation de la transaction : une lecture concurrente ne peut pas remettre l'ancienne valeur en cache.
 */
@Component
public class CachePublic {

    static final String NAME = "settings-public";

    private final CacheManager manager;

    CachePublic(CacheManager manager) {
        this.manager = manager;
    }

    public PublicSettings read(Language language, Supplier<PublicSettings> loader) {
        return cache().get(language.code(), loader::get);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void clear(SettingsUpdated event) {
        cache().clear();
    }

    private Cache cache() {
        return manager.getCache(NAME);
    }
}
