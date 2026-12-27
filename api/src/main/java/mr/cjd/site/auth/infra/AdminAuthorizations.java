package mr.cjd.site.auth.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Réserve la gestion des utilisateurs et des rôles aux administrateurs <b>au niveau de l'URL</b>, avant que Spring ne lise et ne
 * valide le corps de la requête : sans cela, un éditeur qui envoie un corps invalide reçoit un 400 au lieu d'un 403
 * (SC-003). {@code @PreAuthorize} reste sur le contrôleur en défense en profondeur.
 */
@Component
class AdminAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(
                        "/api/admin/users", "/api/admin/users/**", "/api/admin/roles", "/api/admin/roles/**")
                .hasRole("ADMIN"));
    }
}
