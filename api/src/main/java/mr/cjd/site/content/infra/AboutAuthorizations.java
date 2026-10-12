package mr.cjd.site.content.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Droits de « Qui sommes-nous » <b>au niveau de l'URL</b> (R-13), avant la lecture du corps : l'écriture est réservée aux
 * administrateurs ; la lecture reste ouverte aux éditeurs (écran en lecture seule). {@code @PreAuthorize} reste sur le
 * contrôleur en défense en profondeur.
 */
@Component
class AboutAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(HttpMethod.PUT, "/api/admin/about")
                .hasRole("ADMIN")
                .requestMatchers("/api/admin/about", "/api/admin/about/**")
                .hasAnyRole("ADMIN", "EDITOR"));
    }
}
