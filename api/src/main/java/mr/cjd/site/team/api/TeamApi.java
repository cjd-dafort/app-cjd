package mr.cjd.site.team.api;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.media.api.PublicImage;

/** Ce que le site lit du module {@code team} (SPEC 007). Jamais de repli d'une langue sur l'autre. */
public interface TeamApi {

    /** Membres actifs, dans l'ordre. {@code role} est {@code null} quand il est vide dans la langue demandée. */
    List<MemberView> team(Language language);

    /** Partenaires visibles, dans l'ordre. */
    List<PartnerView> visiblePartners();

    /** Noms des partenaires demandés qui existent, visibles ou masqués (bailleur d'une subvention, SPEC 015.1). */
    Map<UUID, String> partnerNames(Collection<UUID> ids);

    /**
     * Logo d'un partenaire, visible ou masqué, en JPEG à imprimer ; vide si le partenaire n'existe pas ou si son logo
     * est un SVG ou illisible : le nom seul est alors imprimé (SPEC 015.1, R-06).
     */
    Optional<byte[]> partnerLogo(UUID id);

    /** Les quatre publics, dans l'ordre ; titre ou texte {@code null} quand vide dans la langue demandée. */
    List<AudienceView> audiences(Language language);

    record MemberView(UUID id, String name, String role, PublicImage portrait) {}

    record PartnerView(UUID id, String name, PublicImage logo, String link) {}

    record AudienceView(String key, String title, String text) {}
}
