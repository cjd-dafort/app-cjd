package mr.cjd.site.commun;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Horloge injectée partout (testable) ; fuseau du club (spec technique §7.3). */
@Configuration
class HorlogeConfig {

    @Bean
    Clock horloge() {
        return Clock.system(ZoneId.of("Africa/Nouakchott"));
    }
}
