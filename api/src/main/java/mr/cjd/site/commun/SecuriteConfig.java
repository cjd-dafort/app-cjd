package mr.cjd.site.commun;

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
 * insuffisant. Les routes qui modifient l'état exigent le jeton CSRF ; {@code GET /api/auth/moi} sert à le poser.
 */
@Configuration
@EnableMethodSecurity
class SecuriteConfig {

    @Bean
    SecurityFilterChain filtreSecurite(HttpSecurity http, List<PersonnalisationSecurite> personnalisations)
            throws Exception {
        // Les règles propres aux modules passent avant les règles générales : la première qui correspond l'emporte.
        for (var personnalisation : personnalisations) {
            personnalisation.personnaliser(http);
        }
        http.authorizeHttpRequests(auth -> auth.requestMatchers(
                                "/api/public/**",
                                "/api/auth/lien",
                                "/api/auth/lien/*",
                                "/api/auth/connexion",
                                "/actuator/health/**")
                        .permitAll()
                        .anyRequest()
                        .authenticated())
                // Jeton CSRF lisible par Angular (cookie XSRF-TOKEN -> en-tête X-XSRF-TOKEN).
                .csrf(csrf -> csrf.csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        .ignoringRequestMatchers("/api/public/messages"))
                .addFilterAfter(new CookieCsrfFilter(), CsrfFilter.class)
                .exceptionHandling(erreurs -> erreurs.authenticationEntryPoint(
                                (requete, reponse, e) -> ReponseProbleme.ecrire(
                                        reponse, HttpStatus.UNAUTHORIZED, "Non connecté", "Connexion requise."))
                        .accessDeniedHandler((requete, reponse, e) -> {
                            if (e instanceof CsrfException) {
                                // Jeton CSRF absent ou périmé (ex. session expirée) : sans rapport avec les droits.
                                ReponseProbleme.ecrire(
                                        reponse,
                                        HttpStatus.FORBIDDEN,
                                        "Requête refusée",
                                        "Votre session a expiré ou la requête est invalide. Rechargez la page.");
                            } else {
                                ReponseProbleme.ecrire(
                                        reponse,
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

    /** Force l'écriture du cookie XSRF-TOKEN (le jeton est sinon généré à la demande, donc jamais envoyé). */
    static class CookieCsrfFilter extends OncePerRequestFilter {
        @Override
        protected void doFilterInternal(HttpServletRequest requete, HttpServletResponse reponse, FilterChain chaine)
                throws ServletException, IOException {
            var jeton = (CsrfToken) requete.getAttribute(CsrfToken.class.getName());
            if (jeton != null) {
                jeton.getToken();
            }
            chaine.doFilter(requete, reponse);
        }
    }
}
