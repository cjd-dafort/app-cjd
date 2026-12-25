package mr.cjd.site.reports.infra;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.reports.domain.Allocation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AllocationRepository extends JpaRepository<Allocation, UUID> {

    List<Allocation> findByGrantIdIn(Collection<UUID> grantIds);

    /** Opérations déjà rattachées à une subvention, quelle qu'elle soit. */
    @Query("select a.transactionId from Allocation a where a.grantId is not null")
    List<UUID> transactionsWithGrant();

    boolean existsByGrantId(UUID grantId);
}
