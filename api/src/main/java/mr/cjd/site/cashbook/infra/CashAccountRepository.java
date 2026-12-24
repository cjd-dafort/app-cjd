package mr.cjd.site.cashbook.infra;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.CashAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface CashAccountRepository extends JpaRepository<CashAccount, UUID> {

    /** Verrouille le compte : un seul contrôle de caisse à la fois, et aucune opération pendant ce temps (SPEC 013.3). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from CashAccount a where a.id = ?1")
    Optional<CashAccount> lock(UUID id);

    List<CashAccount> findAllByOrderByCreatedAtAsc();

    /** Les noms sont enregistrés sans espaces autour : la comparaison sans casse suffit. */
    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, UUID id);

    default boolean nameTaken(String name, UUID except) {
        return except == null ? existsByNameIgnoreCase(name) : existsByNameIgnoreCaseAndIdNot(name, except);
    }
}
