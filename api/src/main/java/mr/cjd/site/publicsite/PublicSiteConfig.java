package mr.cjd.site.publicsite;

import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class PublicSiteConfig {

    /** Par défaut : aucun bilan publié (SPEC 015 non livrée). */
    @Bean
    @ConditionalOnMissingBean(TransparencyPresence.class)
    TransparencyPresence noTransparency() {
        return List::of;
    }
}
