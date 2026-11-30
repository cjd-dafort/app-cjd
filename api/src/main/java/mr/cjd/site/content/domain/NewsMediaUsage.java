package mr.cjd.site.content.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.content.infra.NewsRepository;
import mr.cjd.site.media.api.MediaUsageProvider;
import mr.cjd.site.media.api.UsageMedia;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Dit au module {@code media} quelles actualités utilisent une image : couverture publiée ou de travail. */
@Component
class NewsMediaUsage implements MediaUsageProvider {

    private final NewsRepository news;

    NewsMediaUsage(NewsRepository news) {
        this.news = news;
    }

    @Override
    @Transactional(readOnly = true)
    public List<UsageMedia> usagesDe(UUID mediaId) {
        var usages = new ArrayList<UsageMedia>();
        for (var item : news.findAll()) {
            if (mediaId.equals(item.contentPublished().coverId())
                    || mediaId.equals(item.workingVersion().coverId())) {
                var title = item.workingVersion().title().fr();
                usages.add(new UsageMedia(
                        NewsService.TYPE,
                        item.getId().toString(),
                        "Actualité « " + (title == null ? "sans titre" : title) + " »"));
            }
        }
        return usages;
    }
}
