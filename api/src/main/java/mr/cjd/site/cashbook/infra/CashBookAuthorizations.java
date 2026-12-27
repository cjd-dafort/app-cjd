package mr.cjd.site.cashbook.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Caisse (FR-005, FR-008) : réservée aux administrateurs et aux trésoriers, au niveau de l'URL (avant la lecture du
 * corps : un éditeur reçoit 403 et non 400) ; validation, rejet, annulation et gestion des catégories réservés aux
 * administrateurs. {@code @PreAuthorize} reste sur les contrôleurs en défense en profondeur.
 */
@Component
class CashBookAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(
                        HttpMethod.POST,
                        "/api/admin/cashbook/transactions/*/validate",
                        "/api/admin/cashbook/transactions/*/reject",
                        "/api/admin/cashbook/transactions/*/undo-validation",
                        "/api/admin/cashbook/transactions/bulk-validation/undo",
                        "/api/admin/cashbook/transactions/*/cancel",
                        "/api/admin/cashbook/categories",
                        "/api/admin/cashbook/closings/*")
                .hasRole("ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/admin/cashbook/categories/*")
                .hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/admin/cashbook/categories/*")
                .hasRole("ADMIN")
                .requestMatchers("/api/admin/cashbook", "/api/admin/cashbook/**")
                .hasAnyRole("ADMIN", "TREASURER"));
    }
}
