package mr.cjd.site.media.infra;

import java.util.UUID;
import mr.cjd.site.media.domain.Media;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MediaRepository extends JpaRepository<Media, UUID> {}
