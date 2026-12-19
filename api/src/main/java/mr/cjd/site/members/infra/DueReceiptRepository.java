package mr.cjd.site.members.infra;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.members.domain.DueReceipt;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DueReceiptRepository extends JpaRepository<DueReceipt, UUID> {

    Optional<DueReceipt> findByPaymentId(UUID paymentId);

    List<DueReceipt> findByPaymentIdIn(Collection<UUID> paymentIds);
}
