package mr.cjd.site.reports.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Rapports, subventions et transparence (FR-001) : administrateurs et trésoriers, au niveau de l'URL (un éditeur reçoit
 * 403 avant toute lecture du corps) ; préparer, prévisualiser, publier et dépublier la synthèse publique sont réservés à
 * l'administrateur. {@code @PreAuthorize} reste sur les contrôleurs en défense en profondeur.
 */
@Component
class ReportsAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(HttpMethod.PUT, "/api/admin/transparency/*")
                .hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/admin/transparency/**")
                .hasRole("ADMIN")
                .requestMatchers(
                        "/api/admin/reports",
                        "/api/admin/reports/**",
                        "/api/admin/grants",
                        "/api/admin/grants/**",
                        "/api/admin/allocations",
                        "/api/admin/allocations/**",
                        "/api/admin/transparency",
                        "/api/admin/transparency/**")
                .hasAnyRole("ADMIN", "TREASURER"));
    }
}
