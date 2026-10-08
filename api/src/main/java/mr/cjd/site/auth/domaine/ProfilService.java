package mr.cjd.site.auth.domaine;

import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.auth.infra.UtilisateurRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lecture de l'utilisateur de la session courante. */
@Service
public class ProfilService {

    private final UtilisateurRepository utilisateurs;

    ProfilService(UtilisateurRepository utilisateurs) {
        this.utilisateurs = utilisateurs;
    }

    /** Vide si le compte n'existe plus ou n'est plus actif (la session n'est alors plus valable). */
    @Transactional(readOnly = true)
    public Optional<Utilisateur> actif(UUID id) {
        return utilisateurs.findById(id).filter(Utilisateur::estActif);
    }
}
