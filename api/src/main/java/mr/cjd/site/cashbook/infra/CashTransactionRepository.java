package mr.cjd.site.cashbook.infra;

import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.CashTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CashTransactionRepository extends JpaRepository<CashTransaction, UUID> {

    Optional<CashTransaction> findByReversalOfId(UUID original);

    Optional<CashTransaction> findByFeeOfId(UUID transfer);

    @Query("select count(t) > 0 from CashTransaction t where t.accountId = ?1 or t.targetAccountId = ?1")
    boolean usesAccount(UUID accountId);

    @Query("select count(t) > 0 from CashTransaction t where t.categoryId = ?1")
    boolean usesCategory(UUID categoryId);
}
