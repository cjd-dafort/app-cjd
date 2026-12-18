package mr.cjd.site.auth.web.dto;

import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.auth.domain.LoginMethod;
import mr.cjd.site.auth.domain.Role;
import mr.cjd.site.auth.domain.User;
import mr.cjd.site.auth.domain.UserStatus;

/** Ligne de la liste des utilisateurs (FR-008) ; ne contient jamais le hash du mot de passe. */
public record UserDto(
        UUID id,
        String name,
        String initials,
        String email,
        Role role,
        UserStatus status,
        LoginMethod loginMethod,
        Instant lastActivity,
        boolean invitationExpired) {

    public static UserDto since(User u) {
        return since(u, false);
    }

    /** {@code invitationExpired} : compte invité sans lien d'invitation encore valable. */
    public static UserDto since(User u, boolean invitationExpired) {
        return new UserDto(
                u.getId(),
                u.getName(),
                u.initials(),
                u.getEmail(),
                u.getRole(),
                u.getStatus(),
                u.loginMethod(),
                u.getLastActivity(),
                invitationExpired);
    }
}
