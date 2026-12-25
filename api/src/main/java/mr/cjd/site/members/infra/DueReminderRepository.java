package mr.cjd.site.members.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.members.domain.DueReminder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface DueReminderRepository extends JpaRepository<DueReminder, UUID> {

    List<DueReminder> findByMemberIdOrderByRemindedAtDesc(UUID memberId);

    /** Anonymisation (SPEC 014.3, FR-009). */
    @Modifying
    @Query("delete from DueReminder r where r.memberId = :memberId")
    void deleteOfMember(UUID memberId);
}
