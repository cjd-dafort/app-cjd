package mr.cjd.site.content.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Réserve le constat aux administrateurs et aux éditeurs (SPEC 032) <b>au niveau de l'URL</b>, avant la lecture du corps : un trésorier qui envoie
 * une saisie invalide reçoit un 403, pas un 400 (FR-001, SC-006). {@code @PreAuthorize} reste sur le contrôleur.
 */
@Component
class FindingsAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers("/api/admin/findings", "/api/admin/findings/**")
                .hasAnyRole("ADMIN", "EDITOR"));
    }
}
