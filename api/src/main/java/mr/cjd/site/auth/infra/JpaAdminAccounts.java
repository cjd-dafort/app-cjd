package mr.cjd.site.auth.infra;

import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.auth.api.AdminAccounts;
import mr.cjd.site.auth.domain.Role;
import mr.cjd.site.auth.domain.User;
import mr.cjd.site.auth.domain.UserStatus;
import org.springframework.stereotype.Component;

@Component
class JpaAdminAccounts implements AdminAccounts {

    private final UserRepository users;

    JpaAdminAccounts(UserRepository users) {
        this.users = users;
    }

    @Override
    public Optional<UUID> findActiveAdmin(String email) {
        return users.findByEmail(User.normalize(email))
                .filter(u -> u.getRole() == Role.ADMIN && u.getStatus() == UserStatus.ACTIVE)
                .map(User::getId);
    }
}
