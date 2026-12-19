package mr.cjd.site.members.infra;

import java.util.List;
import mr.cjd.site.members.domain.DueScaleAmount;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DueScaleAmountRepository extends JpaRepository<DueScaleAmount, DueScaleAmount.Key> {

    List<DueScaleAmount> findByFiscalYear(int fiscalYear);
}
