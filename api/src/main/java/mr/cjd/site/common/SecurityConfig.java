package mr.cjd.site.common;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.savedrequest.NullRequestCache;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Sécurité (ADR-0002) : sessions serveur JDBC, CSRF par cookie {@code XSRF-TOKEN}, 401 sans session et 403 avec un rôle
 * insuffisant. Les routes qui modifient l'état exigent le jeton CSRF ; {@code GET /api/auth/me} sert à le poser.
 */
@Configuration
@EnableMethodSecurity
class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilter(HttpSecurity http, List<SecurityCustomization> customizations) throws Exception {
        // Les règles propres aux modules passent avant les règles générales : la première qui correspond l'emporte.
        for (var customization : customizations) {
            customization.customize(http);
        }
        http.authorizeHttpRequests(auth -> auth.requestMatchers(
                                "/api/public/**",
                                "/api/auth/link",
                                "/api/auth/link/*",
                                "/api/auth/login",
                                "/actuator/health/**")
                        .permitAll()
                        .anyRequest()
                        .authenticated())
                // Jeton CSRF lisible par Angular (cookie XSRF-TOKEN -> en-tête X-XSRF-TOKEN).
                .csrf(csrf -> csrf.csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        .ignoringRequestMatchers("/api/public/messages"))
                .addFilterAfter(new CookieCsrfFilter(), CsrfFilter.class)
                .exceptionHandling(errors -> errors.authenticationEntryPoint(
                                (httpRequest, response, e) -> ProblemResponse.write(
                                        response, HttpStatus.UNAUTHORIZED, "Non connecté", "Connexion requise."))
                        .accessDeniedHandler((httpRequest, response, e) -> {
                            if (e instanceof CsrfException) {
                                // Jeton CSRF absent ou périmé (ex. session expirée) : sans rapport avec les droits.
                                ProblemResponse.write(
                                        response,
                                        HttpStatus.FORBIDDEN,
                                        "Requête refusée",
                                        "Votre session a expiré ou la requête est invalide. Rechargez la page.");
                            } else {
                                ProblemResponse.write(
                                        response,
                                        HttpStatus.FORBIDDEN,
                                        "Accès refusé",
                                        "Accès réservé aux administrateurs.");
                            }
                        }))
                // API sans redirection : ne pas mémoriser la requête refusée, sinon chaque appel non connecté à une
                // route protégée créerait une session en base (de quoi remplir la table à volonté).
                .requestCache(cache -> cache.requestCache(new NullRequestCache()))
                .httpBasic(basic -> basic.disable())
                .formLogin(form -> form.disable());
        return http.build();
    }

    /**
     * Force l'écriture du cookie XSRF-TOKEN (le jeton est sinon généré à la demande, donc jamais envoyé), sauf pour
     * l'API publique et les médias (servis par l'API en développement) : le site public ne dépose aucun cookie
     * (SPEC 008, FR-007) et ces lectures n'ont pas besoin de jeton.
     */
    static class CookieCsrfFilter extends OncePerRequestFilter {
        @Override
        protected void doFilterInternal(
                HttpServletRequest httpRequest, HttpServletResponse response, FilterChain string)
                throws ServletException, IOException {
            var token = (CsrfToken) httpRequest.getAttribute(CsrfToken.class.getName());
            var uri = httpRequest.getRequestURI();
            if (token != null && !uri.startsWith("/api/public/") && !uri.startsWith("/media/")) {
                token.getToken();
            }
            string.doFilter(httpRequest, response);
        }
    }
}
