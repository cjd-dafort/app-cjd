package mr.cjd.site.team.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.team.domain.Partner;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface PartnerRepository extends JpaRepository<Partner, UUID> {

    List<Partner> findAllByOrderByPositionAsc();

    List<Partner> findByVisibleTrueOrderByPositionAsc();

    @Query("select coalesce(max(p.position), -1) from Partner p")
    int maxPosition();
}
