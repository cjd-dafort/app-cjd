package mr.cjd.site.content.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Réserve l'accroche aux administrateurs et aux éditeurs (SPEC 032) <b>au niveau de l'URL</b>, avant que Spring ne lise et ne valide le corps :
 * un trésorier qui envoie une saisie invalide reçoit un 403, pas un 400 (FR-001, SC-005). {@code @PreAuthorize} reste
 * sur le contrôleur en défense en profondeur.
 */
@Component
class HeroAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth ->
                auth.requestMatchers("/api/admin/hero", "/api/admin/hero/**").hasAnyRole("ADMIN", "EDITOR"));
    }
}
