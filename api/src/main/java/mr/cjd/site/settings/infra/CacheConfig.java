package mr.cjd.site.settings.infra;

import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Configuration;

/** Active le cache Spring (Caffeine, configuré dans {@code application.yml}). */
@Configuration
@EnableCaching
class CacheConfig {}
