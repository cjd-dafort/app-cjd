package mr.cjd.site.commun;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;

/**
 * Point d'extension : un module ajoute ses filtres à la chaîne de sécurité sans que {@code commun} dépende de lui
 * (évite un cycle entre modules, ADR-0001).
 */
public interface PersonnalisationSecurite {

    void personnaliser(HttpSecurity http) throws Exception;
}
