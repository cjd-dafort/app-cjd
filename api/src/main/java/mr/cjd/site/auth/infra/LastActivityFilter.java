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
import mr.cjd.site.auth.api.CurrentUser;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Met à jour {@code user.last_activity} au plus une fois par intervalle et par utilisateur (R-10), pour ne
 * pas écrire en base à chaque requête. Construit dans la configuration de sécurité (ce n'est pas un bean de filtre).
 */
public class LastActivityFilter extends OncePerRequestFilter {

    private final UserRepository users;
    private final Clock clock;
    private final Duration pas;
    private final ConcurrentHashMap<UUID, Instant> lastUpdates = new ConcurrentHashMap<>();

    public LastActivityFilter(UserRepository users, Clock clock, Duration pas) {
        this.users = users;
        this.clock = clock;
        this.pas = pas;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest httpRequest, HttpServletResponse response, FilterChain string)
            throws ServletException, IOException {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof CurrentUser current) {
            var now = clock.instant();
            var last = lastUpdates.get(current.id());
            if (last == null || !last.plus(pas).isAfter(now)) {
                lastUpdates.put(current.id(), now);
                users.saveActivity(current.id(), now);
            }
        }
        string.doFilter(httpRequest, response);
    }
}
