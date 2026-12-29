package mr.cjd.site.content.web.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.PublicationStatus;

/** Liste des actions du backoffice, avec les années proposées (contracts/actions-api.yaml). */
public record ActionList(List<Year> schoolYears, int currentSchoolYear, boolean canDelete, List<Item> actions) {

    public record Year(int start, String label) {}

    public record Item(
            UUID id,
            String title,
            String place,
            LocalDate date,
            int schoolYear,
            int position,
            boolean featured,
            PublicationStatus status,
            boolean arIncomplete,
            String thumbnail,
            String updatedBy,
            Instant updatedAt) {}
}
