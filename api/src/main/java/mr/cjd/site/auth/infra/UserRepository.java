package mr.cjd.site.auth.infra;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.auth.domain.Role;
import mr.cjd.site.auth.domain.User;
import mr.cjd.site.auth.domain.UserStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface UserRepository extends JpaRepository<User, UUID> {

    /** L'adresse doit déjà être normalisée (voir {@link User#normalize}). */
    Optional<User> findByEmail(String email);

    /** Verrou en écriture : sérialise les désactivations concurrentes (FR-007, R-12). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.role = :role and u.status = :status")
    List<User> findWithLock(@Param("role") Role role, @Param("status") UserStatus status);

    @Transactional
    @Modifying
    @Query("update User u set u.lastActivity = :when where u.id = :id")
    int saveActivity(@Param("id") UUID id, @Param("when") Instant when);
}
