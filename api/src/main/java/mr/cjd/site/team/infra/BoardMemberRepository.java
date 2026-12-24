package mr.cjd.site.team.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.team.domain.BoardMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface BoardMemberRepository extends JpaRepository<BoardMember, UUID> {

    List<BoardMember> findByStatusOrderByPositionAsc(BoardMember.Status status);

    @Query("select coalesce(max(m.position), -1) from BoardMember m where m.status = :status")
    int maxPosition(BoardMember.Status status);

    /** La version avance : un enregistrement concurrent est refusé (409) au lieu de rétablir le lien. */
    @Modifying(flushAutomatically = true, clearAutomatically = false)
    @Query("update BoardMember m set m.registryMemberId = null, m.version = m.version + 1"
            + " where m.registryMemberId = :registryMemberId")
    int unlinkRegistryMember(UUID registryMemberId);
}
