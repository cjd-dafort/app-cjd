package mr.cjd.site.team.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.team.domain.BoardMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface BoardMemberRepository extends JpaRepository<BoardMember, UUID> {

    List<BoardMember> findByStatusOrderByPositionAsc(BoardMember.Status status);

    @Query("select coalesce(max(m.position), -1) from BoardMember m where m.status = :status")
    int maxPosition(BoardMember.Status status);
}
