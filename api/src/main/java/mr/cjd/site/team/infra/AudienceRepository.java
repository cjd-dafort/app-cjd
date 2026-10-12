package mr.cjd.site.team.infra;

import java.util.List;
import mr.cjd.site.team.domain.Audience;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AudienceRepository extends JpaRepository<Audience, String> {

    List<Audience> findAllByOrderByPositionAsc();
}
