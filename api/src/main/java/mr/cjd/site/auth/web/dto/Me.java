package mr.cjd.site.auth.web.dto;

import java.util.UUID;
import mr.cjd.site.auth.domain.Role;
import mr.cjd.site.auth.domain.User;

public record Me(UUID id, String name, String initials, Role role, boolean hasPassword, String email) {

    public static Me since(User user) {
        return new Me(
                user.getId(),
                user.getName(),
                user.initials(),
                user.getRole(),
                user.getPasswordHash() != null,
                user.getEmail());
    }
}
