package mr.cjd.site.commun;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Active les tâches planifiées (`@Scheduled`), par exemple le nettoyage nocturne des médias (SPEC 003). */
@Configuration
@EnableScheduling
class PlanificationConfig {}
