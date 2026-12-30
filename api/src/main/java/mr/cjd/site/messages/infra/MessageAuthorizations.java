package mr.cjd.site.messages.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Messagerie : lecture et traitement ouverts aux administrateurs et aux éditeurs ; suppression et export réservés aux
 * administrateurs ; le trésorier n'a aucun accès (spec FR-012). {@code @PreAuthorize} reste sur le contrôleur en défense
 * en profondeur.
 */
@Component
class MessageAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(HttpMethod.DELETE, "/api/admin/messages/*")
                .hasRole("ADMIN")
                .requestMatchers(
                        "/api/admin/messages/export.*",
                        "/api/admin/messages/deletions",
                        "/api/admin/messages/restorations")
                .hasRole("ADMIN")
                .requestMatchers("/api/admin/messages", "/api/admin/messages/**")
                .hasAnyRole("ADMIN", "EDITOR"));
    }
}
