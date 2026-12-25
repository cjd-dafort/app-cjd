package mr.cjd.site.members.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Registre et cotisations (FR-002) : administrateurs et trésoriers, au niveau de l'URL (un éditeur reçoit 403 avant la
 * lecture du corps) ; barème, annulation d'un paiement et anonymisation réservés aux administrateurs.
 */
@Component
class MembersAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(HttpMethod.PUT, "/api/admin/dues/scales/*")
                .hasRole("ADMIN")
                .requestMatchers("/api/admin/dues/scales/*/correction")
                .hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/admin/dues/payments/*/cancel", "/api/admin/members/*/anonymize")
                .hasRole("ADMIN")
                .requestMatchers("/api/admin/members/export.xlsx")
                .hasRole("ADMIN")
                .requestMatchers("/api/admin/members", "/api/admin/members/**", "/api/admin/dues", "/api/admin/dues/**")
                .hasAnyRole("ADMIN", "TREASURER"));
    }
}
