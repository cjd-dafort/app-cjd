package mr.cjd.site.reports.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.reports.domain.Grant;
import mr.cjd.site.reports.domain.GrantStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface GrantRepository extends JpaRepository<Grant, UUID> {

    List<Grant> findByStatusOrderByStartDateDescFunderAsc(GrantStatus status);

    List<Grant> findAllByOrderByStartDateDescFunderAsc();

    List<Grant> findByPartnerIdOrderByStartDateDescTitleAsc(UUID partnerId);

    /** Retire le rattachement sans changer la version de la subvention : rien n'y change pour qui la modifie. */
    @Modifying
    @Query("update Grant g set g.partnerId = null where g.partnerId = :partnerId")
    void detachPartner(UUID partnerId);
}
