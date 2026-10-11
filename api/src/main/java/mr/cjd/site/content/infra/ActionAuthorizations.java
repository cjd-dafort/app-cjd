package mr.cjd.site.content.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Droits sur les actions <b>au niveau de l'URL</b>, avant la lecture du corps (R-03) : la suppression est réservée aux
 * administrateurs (déclarée en premier, la première règle qui correspond s'applique) ; le reste est ouvert aux
 * administrateurs et aux éditeurs. {@code @PreAuthorize} reste sur le contrôleur en défense en profondeur.
 */
@Component
class ActionAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(HttpMethod.DELETE, "/api/admin/actions/**")
                .hasRole("ADMIN")
                .requestMatchers("/api/admin/actions", "/api/admin/actions/**")
                .hasAnyRole("ADMIN", "EDITOR"));
    }
}
