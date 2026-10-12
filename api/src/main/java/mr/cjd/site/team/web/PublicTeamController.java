package mr.cjd.site.team.web;

import java.time.Duration;
import java.util.List;
import mr.cjd.site.common.Language;
import mr.cjd.site.team.api.TeamApi;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Bureau, partenaires et publics du site, sans session (contrat : contracts/team-api.yaml). */
@RestController
@RequestMapping("/api/public")
class PublicTeamController {

    /** 30 s côté API + au plus 30 s côté site : un changement est visible en moins de 60 s (R-12). */
    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic();

    private final TeamApi team;

    PublicTeamController(TeamApi team) {
        this.team = team;
    }

    @GetMapping("/team")
    ResponseEntity<List<TeamApi.MemberView>> team(@RequestParam(required = false) String lang) {
        return ResponseEntity.ok().cacheControl(CACHE).body(team.team(Language.since(lang)));
    }

    @GetMapping("/partners")
    ResponseEntity<List<TeamApi.PartnerView>> partners() {
        return ResponseEntity.ok().cacheControl(CACHE).body(team.visiblePartners());
    }

    @GetMapping("/audiences")
    ResponseEntity<List<TeamApi.AudienceView>> audiences(@RequestParam(required = false) String lang) {
        return ResponseEntity.ok().cacheControl(CACHE).body(team.audiences(Language.since(lang)));
    }
}
