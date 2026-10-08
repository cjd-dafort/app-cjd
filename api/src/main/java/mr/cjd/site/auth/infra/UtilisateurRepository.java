package mr.cjd.site.auth.infra;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.auth.domaine.Role;
import mr.cjd.site.auth.domaine.StatutUtilisateur;
import mr.cjd.site.auth.domaine.Utilisateur;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface UtilisateurRepository extends JpaRepository<Utilisateur, UUID> {

    /** L'adresse doit déjà être normalisée (voir {@link Utilisateur#normaliser}). */
    Optional<Utilisateur> findByEmail(String email);

    /** Verrou en écriture : sérialise les désactivations concurrentes (FR-007, R-12). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Utilisateur u where u.role = :role and u.statut = :statut")
    List<Utilisateur> findAvecVerrou(@Param("role") Role role, @Param("statut") StatutUtilisateur statut);

    @Transactional
    @Modifying
    @Query("update Utilisateur u set u.derniereActivite = :quand where u.id = :id")
    int enregistrerActivite(@Param("id") UUID id, @Param("quand") Instant quand);
}
