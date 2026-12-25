package mr.cjd.site.auth.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.List;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.domain.LinkConsumptionService;
import mr.cjd.site.auth.domain.LinkConsumptionService.Destination;
import mr.cjd.site.auth.domain.LinkRequestService;
import mr.cjd.site.auth.domain.LoginService;
import mr.cjd.site.auth.domain.ProfileService;
import mr.cjd.site.auth.infra.DeviceLabel;
import mr.cjd.site.auth.infra.RevocationSessions;
import mr.cjd.site.auth.infra.SessionOpening;
import mr.cjd.site.auth.web.dto.Credentials;
import mr.cjd.site.auth.web.dto.LinkRequest;
import mr.cjd.site.auth.web.dto.LoginSucceeded;
import mr.cjd.site.auth.web.dto.Me;
import mr.cjd.site.auth.web.dto.NeutralResponse;
import mr.cjd.site.auth.web.dto.NewPassword;
import mr.cjd.site.auth.web.dto.ProfileUpdate;
import mr.cjd.site.auth.web.dto.SessionDto;
import mr.cjd.site.common.ApiError;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.authentication.logout.CookieClearingLogoutHandler;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Routes d'authentification (contrat : specs/001-auth-utilisateurs/contracts/auth-api.yaml). */
@RestController
@RequestMapping("/api/auth")
class AuthController {

    /** Attribut de session posé à l'ouverture d'un lien de réinitialisation (SPEC 001.1). */
    private static final String RESET_SESSION_ATTRIBUTE = "cjd.passwordReset";

    private final LinkRequestService requestLink;
    private final LinkConsumptionService linkConsumption;
    private final LoginService login;
    private final ProfileService profile;
    private final SessionOpening openingSession;
    private final RevocationSessions revocation;

    AuthController(
            LinkRequestService requestLink,
            LinkConsumptionService linkConsumption,
            LoginService login,
            ProfileService profile,
            SessionOpening openingSession,
            RevocationSessions revocation) {
        this.requestLink = requestLink;
        this.linkConsumption = linkConsumption;
        this.login = login;
        this.profile = profile;
        this.openingSession = openingSession;
        this.revocation = revocation;
    }

    /** Réponse toujours identique, que l'adresse corresponde ou non à un compte actif (FR-003). */
    @PostMapping("/link")
    ResponseEntity<NeutralResponse> requestLink(
            @Valid @RequestBody LinkRequest request, HttpServletRequest httpRequest) {
        requestLink.request(request.email(), request.reason(), httpRequest.getRemoteAddr());
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(NeutralResponse.LINK_REQUEST);
    }

    /** Appelé par la page Angular ouverte depuis l'e-mail ; ouvre la session sur l'appareil qui appelle (R-03). */
    @PostMapping("/link/{token}")
    LoginSucceeded consumeLink(
            @PathVariable String token, HttpServletRequest httpRequest, HttpServletResponse response) {
        var result = linkConsumption.consume(token, httpRequest.getRemoteAddr(), device(httpRequest));
        openingSession.open(httpRequest, response, result.user());
        if (result.destination() == Destination.PASSWORD) {
            // « Mot de passe oublié » : les autres appareils sont déconnectés dès l'ouverture du lien, sans attendre
            // que le nouveau mot de passe soit enregistré (la personne peut fermer la page avant).
            revocation.revokeExcept(
                    result.user().getId(), httpRequest.getSession().getId());
            // Mémorisé pour que le journal distingue une réinitialisation d'un simple changement de mot de passe.
            httpRequest.getSession().setAttribute(RESET_SESSION_ATTRIBUTE, true);
        }
        return new LoginSucceeded(Me.since(result.user()), result.destination());
    }

    /** Message d'échec unique et limitation par adresse et par IP (US2). */
    @PostMapping("/login")
    LoginSucceeded logIn(
            @Valid @RequestBody Credentials identifiers, HttpServletRequest httpRequest, HttpServletResponse response) {
        var user = login.connect(
                identifiers.email(), identifiers.password(), httpRequest.getRemoteAddr(), device(httpRequest));
        openingSession.open(httpRequest, response, user);
        return new LoginSucceeded(Me.since(user), Destination.DASHBOARD);
    }

    /** Définit ou change son mot de passe ; ses autres sessions sont fermées, la session courante reste ouverte. */
    @PutMapping("/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void changePassword(
            @AuthenticationPrincipal CurrentUser current,
            @Valid @RequestBody NewPassword body,
            HttpServletRequest httpRequest) {
        var session = httpRequest.getSession();
        var viaResetLink = session.getAttribute(RESET_SESSION_ATTRIBUTE) != null;
        login.changePassword(current.id(), body.password(), session.getId(), viaResetLink);
        session.removeAttribute(RESET_SESSION_ATTRIBUTE);
    }

    /** Détruit la session côté serveur (la ligne disparaît de la base) et efface le cookie. */
    @PostMapping("/deconnexion")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logOut(HttpServletRequest httpRequest, HttpServletResponse response, Authentication authentication) {
        new SecurityContextLogoutHandler().logout(httpRequest, response, authentication);
        new CookieClearingLogoutHandler("SESSION").logout(httpRequest, response, authentication);
    }

    /** Sert aussi à poser le cookie XSRF-TOKEN avant la première écriture (401 si non connecté). */
    @GetMapping("/me")
    Me me(@AuthenticationPrincipal CurrentUser current) {
        return profile.active(current.id())
                .map(Me::since)
                .orElseThrow(() -> new ApiError(HttpStatus.UNAUTHORIZED, "Non connecté", "Connexion requise."));
    }

    /** Renomme son propre compte (SPEC 001.2) ; l'e-mail et le rôle ne se modifient pas ici. */
    @PatchMapping("/me")
    Me rename(@AuthenticationPrincipal CurrentUser current, @Valid @RequestBody ProfileUpdate body) {
        return Me.since(profile.rename(current.id(), body.name()));
    }

    /** Sessions du seul compte connecté, la courante marquée. */
    @GetMapping("/me/sessions")
    List<SessionDto> sessions(@AuthenticationPrincipal CurrentUser current, HttpServletRequest httpRequest) {
        return revocation.list(current.id(), httpRequest.getSession().getId()).stream()
                .map(s -> new SessionDto(s.id(), s.device(), s.lastActivity(), s.createdAt(), s.current()))
                .toList();
    }

    /** Ferme une session ; inconnue ou d'autrui : 204 sans effet ni fuite, la courante : 409. */
    @DeleteMapping("/me/sessions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void closeSession(
            @AuthenticationPrincipal CurrentUser current, @PathVariable String id, HttpServletRequest httpRequest) {
        var result =
                revocation.revokeOne(current.id(), id, httpRequest.getSession().getId());
        if (result == RevocationSessions.Result.CURRENT) {
            throw new ApiError(
                    HttpStatus.CONFLICT,
                    "Session courante",
                    "C'est la session de cet appareil : utilisez « Se déconnecter ».");
        }
    }

    /** Ferme toutes les autres sessions ; `others=true` est obligatoire. */
    @DeleteMapping("/me/sessions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void closeOtherSessions(
            @AuthenticationPrincipal CurrentUser current,
            @RequestParam(name = "others", required = false) Boolean others,
            HttpServletRequest httpRequest) {
        if (!Boolean.TRUE.equals(others)) {
            throw new ApiError(HttpStatus.BAD_REQUEST, "Paramètre manquant", "Le paramètre others=true est requis.");
        }
        revocation.revokeOthers(current.id(), httpRequest.getSession().getId());
    }

    private static String device(HttpServletRequest request) {
        return DeviceLabel.of(request.getHeader(HttpHeaders.USER_AGENT));
    }
}
