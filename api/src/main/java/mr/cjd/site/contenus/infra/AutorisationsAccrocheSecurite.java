package mr.cjd.site.contenus.infra;

import mr.cjd.site.commun.PersonnalisationSecurite;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Réserve l'accroche aux administrateurs <b>au niveau de l'URL</b>, avant que Spring ne lise et ne valide le corps :
 * un éditeur qui envoie une saisie invalide reçoit un 403, pas un 400 (FR-001, SC-005). {@code @PreAuthorize} reste
 * sur le contrôleur en défense en profondeur.
 */
@Component
class AutorisationsAccrocheSecurite implements PersonnalisationSecurite {

    @Override
    public void personnaliser(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers("/api/admin/accroche", "/api/admin/accroche/**")
                .hasRole("ADMIN"));
    }
}
