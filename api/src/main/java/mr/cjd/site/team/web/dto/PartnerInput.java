package mr.cjd.site.team.web.dto;

import java.util.UUID;

/** Saisie d'un partenaire. {@code visible} vaut « oui » quand il est absent. */
public record PartnerInput(Integer version, String name, UUID logoId, String link, Boolean visible) {

    public boolean visibleOrDefault() {
        return visible == null || visible;
    }
}
