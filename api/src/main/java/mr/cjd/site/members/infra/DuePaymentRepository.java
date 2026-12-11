package mr.cjd.site.members.infra;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.members.domain.DuePayment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface DuePaymentRepository extends JpaRepository<DuePayment, UUID> {

    List<DuePayment> findByDueIdIn(Collection<UUID> dueIds);

    @Query("select count(p) > 0 from DuePayment p, Due d where p.dueId = d.id and d.memberId = :memberId")
    boolean existsForMember(UUID memberId);
}
