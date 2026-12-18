package mr.cjd.site.auth.infra;

import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.auth.domain.LoginToken;
import mr.cjd.site.auth.domain.TokenType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LoginTokenRepository extends JpaRepository<LoginToken, UUID> {

    Optional<LoginToken> findByTokenHash(byte[] tokenHash);

    /** Seul le dernier lien demandé est valable : les précédents non utilisés sont supprimés. */
    @Modifying
    @Query("delete from LoginToken j where j.userId = :userId and j.type = :type and j.usedAt is null")
    int deleteNonUsed(@Param("userId") UUID userId, @Param("type") TokenType type);

    /** Comptes ayant une invitation encore valable (non utilisée, non expirée) : une requête pour toute la liste. */
    @Query("select distinct j.userId from LoginToken j where j.type = mr.cjd.site.auth.domain.TokenType.INVITATION"
            + " and j.usedAt is null and j.expiresAt > :now")
    Set<UUID> findUsersWithValidInvitation(@Param("now") Instant now);

    /** Tous les jetons non utilisés d'un compte, de tout type (désactivation). */
    @Modifying
    @Query("delete from LoginToken j where j.userId = :userId and j.usedAt is null")
    int deleteAllNonUsed(@Param("userId") UUID userId);

    /** Usage unique : la mise à jour conditionnelle résiste aux doubles clics et aux requêtes concurrentes. */
    @Modifying
    @Query("update LoginToken j set j.usedAt = :now" + " where j.id = :id and j.usedAt is null and j.expiresAt > :now")
    int markUsed(@Param("id") UUID id, @Param("now") Instant now);
}
