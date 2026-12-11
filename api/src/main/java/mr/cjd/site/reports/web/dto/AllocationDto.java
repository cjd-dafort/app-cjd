package mr.cjd.site.reports.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.reports.domain.AllocationService;

/** Rattachement d'une opération et son historique (contrat : schéma {@code Allocation}). */
public record AllocationDto(UUID transactionId, UUID grantId, UUID actionId, Integer version, List<Change> history) {

    public record Change(
            Instant changedAt,
            String changedBy,
            UUID grantBefore,
            UUID grantAfter,
            UUID actionBefore,
            UUID actionAfter) {}

    public record Input(UUID grantId, UUID actionId, Integer version) {}

    public static AllocationDto of(AllocationService.View view, Map<UUID, String> names) {
        return new AllocationDto(
                view.transactionId(),
                view.grantId(),
                view.actionId(),
                view.version(),
                view.history().stream()
                        .map(h -> new Change(
                                h.getChangedAt(),
                                names.getOrDefault(h.getChangedBy(), "Compte supprimé"),
                                h.getGrantBefore(),
                                h.getGrantAfter(),
                                h.getActionBefore(),
                                h.getActionAfter()))
                        .toList());
    }
}
