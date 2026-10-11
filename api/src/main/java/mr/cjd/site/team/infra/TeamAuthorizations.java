package mr.cjd.site.team.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Droits du module {@code team} <b>au niveau de l'URL</b> (R-10), avant la lecture du corps. Les règles les plus
 * précises passent d'abord : suppression et écriture des publics = administrateurs ; le reste = administrateurs et
 * éditeurs. {@code @PreAuthorize} reste sur les contrôleurs en défense en profondeur.
 */
@Component
class TeamAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(
                auth -> auth.requestMatchers(HttpMethod.DELETE, "/api/admin/board-members/**", "/api/admin/partners/**")
                        .hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/admin/audiences/**")
                        .hasRole("ADMIN")
                        .requestMatchers(
                                "/api/admin/board-members",
                                "/api/admin/board-members/**",
                                "/api/admin/partners",
                                "/api/admin/partners/**",
                                "/api/admin/audiences",
                                "/api/admin/audiences/**")
                        .hasAnyRole("ADMIN", "EDITOR"));
    }
}
