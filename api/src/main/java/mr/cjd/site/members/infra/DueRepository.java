package mr.cjd.site.members.infra;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.members.domain.Due;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DueRepository extends JpaRepository<Due, UUID> {

    Optional<Due> findByMemberIdAndFiscalYear(UUID memberId, int fiscalYear);

    List<Due> findByFiscalYear(int fiscalYear);

    List<Due> findByMemberId(UUID memberId);

    void deleteByMemberId(UUID memberId);
}
