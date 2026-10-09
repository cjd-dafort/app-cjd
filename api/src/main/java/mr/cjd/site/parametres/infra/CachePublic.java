package mr.cjd.site.parametres.infra;

import java.util.function.Supplier;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.parametres.api.ParametresPublics;
import mr.cjd.site.parametres.domaine.ParametresModifies;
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

    static final String NOM = "parametres-public";

    private final CacheManager gestionnaire;

    CachePublic(CacheManager gestionnaire) {
        this.gestionnaire = gestionnaire;
    }

    public ParametresPublics lire(Langue langue, Supplier<ParametresPublics> chargeur) {
        return cache().get(langue.code(), chargeur::get);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void vider(ParametresModifies evenement) {
        cache().clear();
    }

    private Cache cache() {
        return gestionnaire.getCache(NOM);
    }
}
