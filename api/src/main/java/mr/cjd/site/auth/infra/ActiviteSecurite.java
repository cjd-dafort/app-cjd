package mr.cjd.site.auth.infra;

import java.time.Clock;
import java.time.Duration;
import mr.cjd.site.commun.PersonnalisationSecurite;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.stereotype.Component;

/** Branche le suivi de la dernière activité sur la chaîne de sécurité (R-10). */
@Component
class ActiviteSecurite implements PersonnalisationSecurite {

    private final UtilisateurRepository utilisateurs;
    private final Clock horloge;
    private final Duration pas;

    ActiviteSecurite(
            UtilisateurRepository utilisateurs,
            Clock horloge,
            @Value("${cjd.auth.pas-derniere-activite}") Duration pas) {
        this.utilisateurs = utilisateurs;
        this.horloge = horloge;
        this.pas = pas;
    }

    @Override
    public void personnaliser(HttpSecurity http) {
        http.addFilterAfter(
                new FiltreDerniereActivite(utilisateurs, horloge, pas), AnonymousAuthenticationFilter.class);
    }
}
