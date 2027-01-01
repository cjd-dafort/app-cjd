package mr.cjd.site.members.infra;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.members.domain.MemberPhotoUndo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MemberPhotoUndoRepository extends JpaRepository<MemberPhotoUndo, UUID> {

    @Query("select u.memberId from MemberPhotoUndo u where u.changedAt <= :limit")
    List<UUID> expired(Instant limit);
}
