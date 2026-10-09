package mr.cjd.site.common;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;

/**
 * Point d'extension : un module ajoute ses filtres à la chaîne de sécurité sans que {@code common} dépende de lui
 * (évite un cycle entre modules, ADR-0001).
 */
public interface SecurityCustomization {

    void customize(HttpSecurity http) throws Exception;
}
