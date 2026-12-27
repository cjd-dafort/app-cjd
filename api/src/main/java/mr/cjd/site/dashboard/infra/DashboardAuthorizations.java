package mr.cjd.site.dashboard.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Tableau de bord : tout rôle connecté (le contenu dépend du rôle) ; journal complet : administrateurs seulement.
 * {@code @PreAuthorize} reste sur le contrôleur du journal en défense en profondeur.
 */
@Component
class DashboardAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers("/api/admin/audit-log", "/api/admin/audit-log/**")
                .hasRole("ADMIN")
                .requestMatchers("/api/admin/dashboard", "/api/admin/search")
                .hasAnyRole("ADMIN", "EDITOR", "TREASURER"));
    }
}
