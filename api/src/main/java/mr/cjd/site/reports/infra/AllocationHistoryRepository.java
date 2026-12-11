package mr.cjd.site.reports.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.reports.domain.AllocationHistory;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AllocationHistoryRepository extends JpaRepository<AllocationHistory, UUID> {

    List<AllocationHistory> findByTransactionIdOrderByChangedAtDesc(UUID transactionId);
}
