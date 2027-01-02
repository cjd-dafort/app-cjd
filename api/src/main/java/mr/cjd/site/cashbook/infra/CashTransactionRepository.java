package mr.cjd.site.cashbook.infra;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.CashTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CashTransactionRepository extends JpaRepository<CashTransaction, UUID> {

    Optional<CashTransaction> findByReversalOfId(UUID original);

    Optional<CashTransaction> findByFeeOfId(UUID transfer);

    /** Parts d'un versement repris, réparti sur plusieurs exercices (SPEC 038). */
    List<CashTransaction> findByDateGroupIdOrderByNumberYearAscNumberSeqAsc(UUID dateGroupId);

    /** Verrouille l'opération et les autres parts de son versement, toujours dans le même ordre. */
    @Query(
            value = "select id from cash_transaction where id = :id or date_group_id ="
                    + " (select date_group_id from cash_transaction where id = :id) order by id for no key update",
            nativeQuery = true)
    List<UUID> lockWithParts(UUID id);

    @Query("select count(t) > 0 from CashTransaction t where t.accountId = ?1 or t.targetAccountId = ?1")
    boolean usesAccount(UUID accountId);

    @Query("select count(t) > 0 from CashTransaction t where t.categoryId = ?1")
    boolean usesCategory(UUID categoryId);
}
