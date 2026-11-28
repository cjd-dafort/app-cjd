package mr.cjd.site.content.infra;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.content.domain.NewsItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface NewsRepository extends JpaRepository<NewsItem, UUID> {

    /** Actualités en ligne, de la plus récente à la plus ancienne (date affichée, puis date de publication). */
    @Query(
            "select n from NewsItem n where n.status in (mr.cjd.site.common.PublicationStatus.PUBLISHED, mr.cjd.site.common.PublicationStatus.PUBLISHED_MODIFIED) order by n.displayDate desc, n.publishedAt desc")
    List<NewsItem> findOnline();

    Optional<NewsItem> findBySlug(String slug);

    boolean existsBySlugAndIdNot(String slug, UUID id);

    boolean existsBySlug(String slug);

    /** Actualités programmées dont l'heure est arrivée. */
    @Query(
            "select n from NewsItem n where n.status = mr.cjd.site.common.PublicationStatus.SCHEDULED and n.scheduledFor <= :now order by n.scheduledFor")
    List<NewsItem> findDue(Instant now);

    @Query("select n from NewsItem n order by n.updatedAt desc nulls last")
    List<NewsItem> findAllRecentFirst();
}
