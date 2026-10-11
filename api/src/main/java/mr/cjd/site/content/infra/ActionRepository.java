package mr.cjd.site.content.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.content.domain.Action;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ActionRepository extends JpaRepository<Action, UUID> {

    /** Actions en ligne (publiées, avec ou sans modifications en attente). */
    @Query("select a from Action a where a.status <> :draft")
    List<Action> findOnline(PublicationStatus draft);

    default List<Action> findOnline() {
        return findOnline(PublicationStatus.DRAFT);
    }

    /** Plus grande position des actions en ligne d'une année, -1 s'il n'y en a aucune. */
    @Query(
            "select coalesce(max(a.position), -1) from Action a where a.status <> mr.cjd.site.common.PublicationStatus.DRAFT and a.schoolYear = :year")
    int maxPosition(int year);

    /** Actions en ligne mises en avant dans une année. */
    @Query(
            "select a from Action a where a.status <> mr.cjd.site.common.PublicationStatus.DRAFT and a.schoolYear = :year and a.featured = true")
    List<Action> findFeatured(int year);
}
