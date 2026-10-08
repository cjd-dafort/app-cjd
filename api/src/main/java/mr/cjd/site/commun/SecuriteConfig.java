package mr.cjd.site.commun;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;

/**
 * Socle de sécurité (ADR-0002). La connexion (lien magique, mot de passe, sessions JDBC) arrive avec la SPEC 001.
 */
@Configuration
class SecuriteConfig {

    @Bean
    SecurityFilterChain filtreSecurite(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(
                                "/api/public/**", "/api/auth/**", "/actuator/health/**")
                        .permitAll()
                        .anyRequest()
                        .authenticated())
                // Jeton CSRF lisible par Angular (cookie XSRF-TOKEN -> en-tête X-XSRF-TOKEN).
                .csrf(csrf -> csrf.csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        .ignoringRequestMatchers("/api/public/messages"))
                .httpBasic(basic -> basic.disable())
                .formLogin(form -> form.disable());
        return http.build();
    }
}
