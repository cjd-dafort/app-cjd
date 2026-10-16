package mr.cjd.site.auth.infra;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.domain.Role;
import mr.cjd.site.auth.domain.User;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Component;

/** Ouvre la session serveur d'un utilisateur authentifié : rotation de l'identifiant, contexte de sécurité, appareil. */
@Component
public class SessionOpening {

    static final String DEVICE_ATTRIBUTE = "device";
    private static final int DEVICE_LENGTH = 100;

    private final SecurityContextRepository contexts = new HttpSessionSecurityContextRepository();

    public void open(HttpServletRequest httpRequest, HttpServletResponse response, User user) {
        if (httpRequest.getSession(false) != null) {
            httpRequest.changeSessionId(); // contre la fixation de session
        }
        var principal = new CurrentUser(user.getId(), user.getRole() == Role.ADMIN);
        var authentication = UsernamePasswordAuthenticationToken.authenticated(
                principal,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name())));
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, httpRequest, response);
        httpRequest.getSession().setAttribute(DEVICE_ATTRIBUTE, abbreviate(httpRequest.getHeader("User-Agent")));
    }

    private static String abbreviate(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return "unknown";
        }
        return userAgent.length() <= DEVICE_LENGTH ? userAgent : userAgent.substring(0, DEVICE_LENGTH);
    }
}
