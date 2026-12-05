package mr.cjd.site.common;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Active les tâches planifiées (`@Scheduled`), par exemple le nettoyage nocturne des médias (SPEC 003).
 *
 * <p>SPEC 012 : désactivées pour les commandes d'exploitation ({@code migrate}, {@code create-admin}), qui ne doivent
 * lancer aucune tâche de fond.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "cjd.scheduling.enabled", havingValue = "true", matchIfMissing = true)
class SchedulingConfig {}
