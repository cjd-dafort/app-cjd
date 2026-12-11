package mr.cjd.site.reports.infra;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.reports.domain.Allocation;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AllocationRepository extends JpaRepository<Allocation, UUID> {

    List<Allocation> findByGrantIdIn(Collection<UUID> grantIds);

    boolean existsByGrantId(UUID grantId);
}
