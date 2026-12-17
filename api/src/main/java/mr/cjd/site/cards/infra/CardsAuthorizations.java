package mr.cjd.site.cards.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Cartes de membre (FR-008, FR-012) : trésoriers et administrateurs au niveau de l'URL ; la révocation est réservée à
 * l'administrateur. La vérification publique ({@code /api/public/**}) est ouverte par {@code SecurityConfig}.
 * {@code @PreAuthorize} reste sur les contrôleurs en défense en profondeur.
 */
@Component
class CardsAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(HttpMethod.POST, "/api/admin/cards/*/revoke")
                .hasRole("ADMIN")
                .requestMatchers(
                        "/api/admin/cards",
                        "/api/admin/cards/**",
                        "/api/admin/members/*/card",
                        "/api/admin/members/*/cards")
                .hasAnyRole("ADMIN", "TREASURER"));
    }
}
