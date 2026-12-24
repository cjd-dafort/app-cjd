package mr.cjd.site.cashbook.infra;

import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.CashCount;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CashCountRepository extends JpaRepository<CashCount, UUID> {

    boolean existsByAccountId(UUID accountId);

    Optional<CashCount> findFirstByAccountIdOrderByCountedAtDesc(UUID accountId);
}
