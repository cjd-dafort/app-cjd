package mr.cjd.site.reports.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.reports.domain.Grant;
import mr.cjd.site.reports.domain.GrantStatus;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GrantRepository extends JpaRepository<Grant, UUID> {

    List<Grant> findByStatusOrderByStartDateDescFunderAsc(GrantStatus status);

    List<Grant> findAllByOrderByStartDateDescFunderAsc();
}
