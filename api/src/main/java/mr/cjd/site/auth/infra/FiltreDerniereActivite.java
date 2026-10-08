package mr.cjd.site.auth.infra;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import mr.cjd.site.auth.api.UtilisateurActuel;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Met à jour {@code utilisateur.derniere_activite} au plus une fois par intervalle et par utilisateur (R-10), pour ne
 * pas écrire en base à chaque requête. Construit dans la configuration de sécurité (ce n'est pas un bean de filtre).
 */
public class FiltreDerniereActivite extends OncePerRequestFilter {

    private final UtilisateurRepository utilisateurs;
    private final Clock horloge;
    private final Duration pas;
    private final ConcurrentHashMap<UUID, Instant> dernieresMisesAJour = new ConcurrentHashMap<>();

    public FiltreDerniereActivite(UtilisateurRepository utilisateurs, Clock horloge, Duration pas) {
        this.utilisateurs = utilisateurs;
        this.horloge = horloge;
        this.pas = pas;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest requete, HttpServletResponse reponse, FilterChain chaine)
            throws ServletException, IOException {
        var authentification = SecurityContextHolder.getContext().getAuthentication();
        if (authentification != null && authentification.getPrincipal() instanceof UtilisateurActuel actuel) {
            var maintenant = horloge.instant();
            var derniere = dernieresMisesAJour.get(actuel.id());
            if (derniere == null || !derniere.plus(pas).isAfter(maintenant)) {
                dernieresMisesAJour.put(actuel.id(), maintenant);
                utilisateurs.enregistrerActivite(actuel.id(), maintenant);
            }
        }
        chaine.doFilter(requete, reponse);
    }
}
