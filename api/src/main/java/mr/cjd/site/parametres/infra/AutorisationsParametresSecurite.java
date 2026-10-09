package mr.cjd.site.parametres.infra;

import mr.cjd.site.commun.PersonnalisationSecurite;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Réserve les paramètres aux administrateurs <b>au niveau de l'URL</b>, avant que Spring ne lise et ne valide le
 * corps ou le fichier envoyé : sans cela, un éditeur qui envoie un corps invalide reçoit un 400 au lieu d'un 403
 * (FR-001, SC-005). {@code @PreAuthorize} reste sur le contrôleur en défense en profondeur.
 */
@Component
class AutorisationsParametresSecurite implements PersonnalisationSecurite {

    @Override
    public void personnaliser(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers("/api/admin/parametres", "/api/admin/parametres/**")
                .hasRole("ADMIN"));
    }
}
