package mr.cjd.site.auth.infra;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import org.springframework.stereotype.Component;

@Component
class JpaUserNames implements UserNames {

    private final UserRepository users;

    JpaUserNames(UserRepository users) {
        this.users = users;
    }

    @Override
    public Map<UUID, String> names(Collection<UUID> ids) {
        var names = new HashMap<UUID, String>();
        if (ids.isEmpty()) {
            return names;
        }
        users.findAllById(ids).forEach(u -> names.put(u.getId(), u.getName()));
        return names;
    }

    @Override
    public Map<UUID, String> roles(Collection<UUID> ids) {
        var roles = new HashMap<UUID, String>();
        users.findAllById(ids).forEach(u -> roles.put(u.getId(), u.getRole().name()));
        return roles;
    }
}
