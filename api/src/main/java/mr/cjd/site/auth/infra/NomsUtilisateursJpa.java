package mr.cjd.site.auth.infra;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.api.NomsUtilisateurs;
import org.springframework.stereotype.Component;

@Component
class NomsUtilisateursJpa implements NomsUtilisateurs {

    private final UtilisateurRepository utilisateurs;

    NomsUtilisateursJpa(UtilisateurRepository utilisateurs) {
        this.utilisateurs = utilisateurs;
    }

    @Override
    public Map<UUID, String> noms(Collection<UUID> ids) {
        var noms = new HashMap<UUID, String>();
        if (ids.isEmpty()) {
            return noms;
        }
        utilisateurs.findAllById(ids).forEach(u -> noms.put(u.getId(), u.getNom()));
        return noms;
    }
}
