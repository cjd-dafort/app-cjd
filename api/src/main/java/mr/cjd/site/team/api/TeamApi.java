package mr.cjd.site.team.api;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.media.api.PublicImage;

/** Ce que le site lit du module {@code team} (SPEC 007). Jamais de repli d'une langue sur l'autre. */
public interface TeamApi {

    /** Membres actifs, dans l'ordre. {@code role} est {@code null} quand il est vide dans la langue demandée. */
    List<MemberView> team(Language language);

    /** Partenaires visibles, dans l'ordre. */
    List<PartnerView> visiblePartners();

    /** Les quatre publics, dans l'ordre ; titre ou texte {@code null} quand vide dans la langue demandée. */
    List<AudienceView> audiences(Language language);

    record MemberView(UUID id, String name, String role, PublicImage portrait) {}

    record PartnerView(UUID id, String name, PublicImage logo, String link) {}

    record AudienceView(String key, String title, String text) {}
}
