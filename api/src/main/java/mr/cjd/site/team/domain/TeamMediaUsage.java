package mr.cjd.site.team.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.media.api.MediaUsageProvider;
import mr.cjd.site.media.api.UsageMedia;
import mr.cjd.site.team.infra.BoardMemberRepository;
import mr.cjd.site.team.infra.PartnerRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Dit au module {@code media} quels portraits et logos sont utilisés (R-11) : ils ne sont ni supprimés ni nettoyés. */
@Component
class TeamMediaUsage implements MediaUsageProvider {

    private final BoardMemberRepository members;
    private final PartnerRepository partners;

    TeamMediaUsage(BoardMemberRepository members, PartnerRepository partners) {
        this.members = members;
        this.partners = partners;
    }

    @Override
    @Transactional(readOnly = true)
    public List<UsageMedia> usagesDe(UUID mediaId) {
        var usages = new ArrayList<UsageMedia>();
        for (var member : members.findAll()) {
            if (mediaId.equals(member.getPortraitId())) {
                usages.add(new UsageMedia(
                        TeamService.MEMBER_TYPE, member.getId().toString(), "Membre « " + member.getName() + " »"));
            }
        }
        for (var partner : partners.findAll()) {
            if (mediaId.equals(partner.getLogoId())) {
                usages.add(new UsageMedia(
                        TeamService.PARTNER_TYPE,
                        partner.getId().toString(),
                        "Partenaire « " + partner.getName() + " »"));
            }
        }
        return usages;
    }
}
