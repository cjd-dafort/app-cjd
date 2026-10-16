package mr.cjd.site.auth.infra;

import java.time.Clock;
import java.time.Duration;
import mr.cjd.site.common.SecurityCustomization;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.stereotype.Component;

/** Branche le suivi de la dernière activité sur la chaîne de sécurité (R-10). */
@Component
class SecurityActivity implements SecurityCustomization {

    private final UserRepository users;
    private final Clock clock;
    private final Duration pas;

    SecurityActivity(UserRepository users, Clock clock, @Value("${cjd.auth.last-activity-interval}") Duration pas) {
        this.users = users;
        this.clock = clock;
        this.pas = pas;
    }

    @Override
    public void customize(HttpSecurity http) {
        http.addFilterAfter(new LastActivityFilter(users, clock, pas), AnonymousAuthenticationFilter.class);
    }
}
