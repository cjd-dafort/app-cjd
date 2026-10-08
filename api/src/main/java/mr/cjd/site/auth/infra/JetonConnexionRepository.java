package mr.cjd.site.auth.infra;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.auth.domaine.JetonConnexion;
import mr.cjd.site.auth.domaine.TypeJeton;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface JetonConnexionRepository extends JpaRepository<JetonConnexion, UUID> {

    Optional<JetonConnexion> findByJetonHash(byte[] jetonHash);

    /** Seul le dernier lien demandé est valable : les précédents non utilisés sont supprimés. */
    @Modifying
    @Query(
            "delete from JetonConnexion j where j.utilisateurId = :utilisateurId and j.type = :type and j.utiliseLe is null")
    int supprimerNonUtilises(@Param("utilisateurId") UUID utilisateurId, @Param("type") TypeJeton type);

    /** Tous les jetons non utilisés d'un compte, de tout type (désactivation). */
    @Modifying
    @Query("delete from JetonConnexion j where j.utilisateurId = :utilisateurId and j.utiliseLe is null")
    int supprimerTousNonUtilises(@Param("utilisateurId") UUID utilisateurId);

    /** Usage unique : la mise à jour conditionnelle résiste aux doubles clics et aux requêtes concurrentes. */
    @Modifying
    @Query("update JetonConnexion j set j.utiliseLe = :maintenant"
            + " where j.id = :id and j.utiliseLe is null and j.expireLe > :maintenant")
    int marquerUtilise(@Param("id") UUID id, @Param("maintenant") Instant maintenant);
}
