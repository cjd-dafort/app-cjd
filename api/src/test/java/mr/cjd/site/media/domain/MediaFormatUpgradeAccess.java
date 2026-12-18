package mr.cjd.site.media.domain;

import org.springframework.stereotype.Component;

/** Accès de test au rattrapage des formats (classe du paquet {@code domain}, non publique). */
@Component
public class MediaFormatUpgradeAccess {

    private final MediaFormatUpgrade upgrade;

    MediaFormatUpgradeAccess(MediaFormatUpgrade upgrade) {
        this.upgrade = upgrade;
    }

    /** Lance un passage ; renvoie le nombre de médias mis au nouveau format. */
    public int run() {
        return upgrade.upgrade();
    }
}
