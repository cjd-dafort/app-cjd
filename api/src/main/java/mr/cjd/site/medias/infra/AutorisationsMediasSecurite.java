package mr.cjd.site.medias.infra;

import mr.cjd.site.commun.PersonnalisationSecurite;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Les routes des médias exigent une session avec le rôle Administrateur <b>ou</b> Éditeur (FR-012). L'emplacement
 * « logo du club » est réservé aux administrateurs : ce contrôle est dans {@code MediasService}, car l'emplacement
 * vient du corps de la requête et non de l'URL.
 */
@Component
class AutorisationsMediasSecurite implements PersonnalisationSecurite {

    @Override
    public void personnaliser(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers("/api/admin/medias", "/api/admin/medias/**")
                .hasAnyRole("ADMIN", "EDITEUR"));
    }
}
