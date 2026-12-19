package mr.cjd.site.members.infra;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.members.domain.DueMonth;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface DueMonthRepository extends JpaRepository<DueMonth, DueMonth.Key> {

    List<DueMonth> findByDueIdIn(Collection<UUID> dueIds);

    void deleteByDueIdIn(Collection<UUID> dueIds);

    @Modifying
    @Query("delete from DueMonth m where m.dueId in (select d.id from Due d where d.memberId = :memberId)")
    void deleteOfMember(UUID memberId);
}
