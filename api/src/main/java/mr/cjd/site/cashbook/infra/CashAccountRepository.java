package mr.cjd.site.cashbook.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.CashAccount;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CashAccountRepository extends JpaRepository<CashAccount, UUID> {

    List<CashAccount> findAllByOrderByCreatedAtAsc();

    /** Les noms sont enregistrés sans espaces autour : la comparaison sans casse suffit. */
    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, UUID id);

    default boolean nameTaken(String name, UUID except) {
        return except == null ? existsByNameIgnoreCase(name) : existsByNameIgnoreCaseAndIdNot(name, except);
    }
}
