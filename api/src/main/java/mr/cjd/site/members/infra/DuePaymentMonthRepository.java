package mr.cjd.site.members.infra;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.members.domain.DuePaymentMonth;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DuePaymentMonthRepository extends JpaRepository<DuePaymentMonth, DuePaymentMonth.Key> {

    List<DuePaymentMonth> findByPaymentIdIn(Collection<UUID> paymentIds);
}
