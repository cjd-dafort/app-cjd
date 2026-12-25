package mr.cjd.site.reports.infra;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.reports.domain.Grant;
import mr.cjd.site.reports.domain.GrantStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface GrantRepository extends JpaRepository<Grant, UUID> {

    /** {@code ONGOING} réunit « Accordée » et « En cours » ; {@code CLOSED} : clôturées ({@link Grant}, R-01). */
    List<Grant> findByStoredStatusOrderByStartDateDescFunderAsc(GrantStatus storedStatus);

    List<Grant> findAllByOrderByStartDateDescFunderAsc();

    List<Grant> findByPartnerIdOrderByStartDateDescTitleAsc(UUID partnerId);

    /** Verrou pendant un rattachement en lot : exclut une clôture simultanée (R-03). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select g from Grant g where g.id = :id")
    Optional<Grant> findForUpdate(UUID id);
}
