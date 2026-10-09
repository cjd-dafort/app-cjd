package mr.cjd.site.medias.infra;

import java.util.UUID;
import mr.cjd.site.medias.domaine.Media;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MediaRepository extends JpaRepository<Media, UUID> {}
