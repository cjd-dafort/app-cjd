package mr.cjd.site.media.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Les routes des médias exigent une session avec le rôle Administrateur <b>ou</b> Éditeur (FR-012). L'emplacement
 * « logo du club » est réservé aux administrateurs : ce contrôle est dans {@code MediaService}, car l'emplacement
 * vient du corps de la requête et non de l'URL.
 */
@Component
class MediaAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth ->
                auth.requestMatchers("/api/admin/media", "/api/admin/media/**").hasAnyRole("ADMIN", "EDITOR"));
    }
}
