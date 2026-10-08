package mr.cjd.site.auth.infra;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import mr.cjd.site.auth.api.UtilisateurActuel;
import mr.cjd.site.auth.domaine.Role;
import mr.cjd.site.auth.domaine.Utilisateur;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Component;

/** Ouvre la session serveur d'un utilisateur authentifié : rotation de l'identifiant, contexte de sécurité, appareil. */
@Component
public class OuvertureSession {

    static final String ATTRIBUT_APPAREIL = "appareil";
    private static final int LONGUEUR_APPAREIL = 100;

    private final SecurityContextRepository contextes = new HttpSessionSecurityContextRepository();

    public void ouvrir(HttpServletRequest requete, HttpServletResponse reponse, Utilisateur utilisateur) {
        if (requete.getSession(false) != null) {
            requete.changeSessionId(); // contre la fixation de session
        }
        var principal = new UtilisateurActuel(utilisateur.getId(), utilisateur.getRole() == Role.ADMIN);
        var authentification = UsernamePasswordAuthenticationToken.authenticated(
                principal,
                null,
                List.of(new SimpleGrantedAuthority(
                        "ROLE_" + utilisateur.getRole().name())));
        var contexte = SecurityContextHolder.createEmptyContext();
        contexte.setAuthentication(authentification);
        SecurityContextHolder.setContext(contexte);
        contextes.saveContext(contexte, requete, reponse);
        requete.getSession().setAttribute(ATTRIBUT_APPAREIL, abreger(requete.getHeader("User-Agent")));
    }

    private static String abreger(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return "inconnu";
        }
        return userAgent.length() <= LONGUEUR_APPAREIL ? userAgent : userAgent.substring(0, LONGUEUR_APPAREIL);
    }
}
