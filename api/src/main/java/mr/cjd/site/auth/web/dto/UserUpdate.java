package mr.cjd.site.auth.web.dto;

import mr.cjd.site.auth.domain.Role;
import mr.cjd.site.auth.domain.UserStatus;

/**
 * Modification partielle : {@code role} pour changer de rôle ; {@code status} = {@code DISABLED} pour désactiver,
 * {@code ACTIVE} pour réactiver. Le statut {@code INVITED} n'est pas modifiable à la main.
 */
public record UserUpdate(Role role, UserStatus status) {}
