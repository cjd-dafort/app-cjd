package mr.cjd.site.reports.infra;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.reports.domain.Grant;
import mr.cjd.site.team.api.PartnerDeleted;
import mr.cjd.site.team.api.PartnerFundings;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Lien entre les subventions et les partenaires, vu du module {@code team} (SPEC 007.2). */
@Component
class PartnerGrants implements PartnerFundings {

    private final GrantRepository grants;

    PartnerGrants(GrantRepository grants) {
        this.grants = grants;
    }

    @Override
    public List<String> grantTitles(UUID partnerId) {
        return grants.findByPartnerIdOrderByStartDateDescTitleAsc(partnerId).stream()
                .map(Grant::getTitle)
                .toList();
    }

    @EventListener
    void on(PartnerDeleted event) {
        grants.detachPartner(event.partnerId());
    }
}
