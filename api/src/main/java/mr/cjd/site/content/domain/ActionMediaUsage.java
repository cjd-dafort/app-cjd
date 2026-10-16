package mr.cjd.site.content.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.content.infra.ActionRepository;
import mr.cjd.site.media.api.MediaUsageProvider;
import mr.cjd.site.media.api.UsageMedia;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Dit au module {@code media} quelles actions utilisent une photo (R-12) : la photo publiée <b>et</b> celle de la version
 * de travail comptent, sinon le nettoyage supprimerait au bout de 30 jours une photo en ligne ou en préparation.
 */
@Component
class ActionMediaUsage implements MediaUsageProvider {

    private final ActionRepository actions;

    ActionMediaUsage(ActionRepository actions) {
        this.actions = actions;
    }

    @Override
    @Transactional(readOnly = true)
    public List<UsageMedia> usagesDe(UUID mediaId) {
        var usages = new ArrayList<UsageMedia>();
        for (var action : actions.findAll()) {
            if (mediaId.equals(action.contentPublished().photoId())
                    || mediaId.equals(action.workingVersion().photoId())) {
                var title = action.workingVersion().title().fr();
                usages.add(new UsageMedia(
                        ActionService.TYPE,
                        action.getId().toString(),
                        "Action « " + (title == null ? "sans titre" : title) + " »"));
            }
        }
        return usages;
    }
}
