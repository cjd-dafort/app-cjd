package mr.cjd.site.content.infra;

import mr.cjd.site.common.SecurityCustomization;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.stereotype.Component;

/**
 * Droits sur les actualités <b>au niveau de l'URL</b> : administrateurs et éditeurs (SPEC 001). {@code @PreAuthorize}
 * reste sur le contrôleur en défense en profondeur.
 */
@Component
class NewsAuthorizations implements SecurityCustomization {

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth ->
                auth.requestMatchers("/api/admin/news", "/api/admin/news/**").hasAnyRole("ADMIN", "EDITOR"));
    }
}
