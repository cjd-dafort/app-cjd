package mr.cjd.site.media.infra;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.media.domain.Media;
import mr.cjd.site.media.domain.Slot;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MediaRepository extends JpaRepository<Media, UUID> {

    /** Médias de ces emplacements (rattrapage des formats, SPEC 003.1). */
    List<Media> findBySlotIn(Collection<Slot> slots);
}
