package mr.cjd.site.members.infra;

import mr.cjd.site.members.domain.MemberPhotoService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Efface les photos remplacées ou retirées une fois « Annuler » passé (SPEC 021.2, FR-005). */
@Component
class MemberPhotoPurge {

    private final MemberPhotoService photos;

    MemberPhotoPurge(MemberPhotoService photos) {
        this.photos = photos;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 60_000)
    void purge() {
        photos.purgeExpired();
    }
}
