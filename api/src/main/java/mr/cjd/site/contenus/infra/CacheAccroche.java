package mr.cjd.site.contenus.infra;

import java.util.function.Supplier;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.contenus.api.AffichageAccroche;
import mr.cjd.site.contenus.domaine.AccrochePubliee;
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
public class CacheAccroche {

    static final String NOM = "accroche-public";

    private final CacheManager gestionnaire;

    CacheAccroche(CacheManager gestionnaire) {
        this.gestionnaire = gestionnaire;
    }

    public AffichageAccroche lire(Langue langue, Supplier<AffichageAccroche> chargeur) {
        return cache().get(langue.code(), chargeur::get);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void vider(AccrochePubliee evenement) {
        cache().clear();
    }

    private Cache cache() {
        return gestionnaire.getCache(NOM);
    }
}
