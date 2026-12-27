package mr.cjd.site.dashboard.domain;

import java.util.Comparator;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.SearchFold;
import org.springframework.http.HttpStatus;

/** Tri du journal (SPEC 030) : par défaut, de la plus récente à la plus ancienne. */
public record AuditLogSort(Key key, boolean ascending) {

    public enum Key {
        AT,
        ACTOR,
        ACTION,
        DETAIL,
        DOMAIN
    }

    public static final AuditLogSort NEWEST_FIRST = new AuditLogSort(Key.AT, false);

    public static AuditLogSort parse(String sort, String direction) {
        var ascending = "asc".equals(direction);
        if (direction != null && !ascending && !"desc".equals(direction)) {
            throw invalid();
        }
        if (sort == null) {
            return new AuditLogSort(Key.AT, ascending);
        }
        for (var key : Key.values()) {
            if (key.name().toLowerCase(java.util.Locale.ROOT).equals(sort)) {
                return new AuditLogSort(key, ascending);
            }
        }
        throw invalid();
    }

    /** Ordre des lignes déjà résolues : les noms et les phrases ne sont pas dans la table. */
    Comparator<AuditLogEntry> comparator() {
        Comparator<AuditLogEntry> order = switch (key) {
            case AT -> Comparator.comparing(AuditLogEntry::at);
            case ACTOR -> Comparator.comparing(e -> SearchFold.fold(e.actorName()));
            case ACTION -> Comparator.comparing(e -> SearchFold.fold(e.actionLabel()));
            case DETAIL -> Comparator.comparing(e -> SearchFold.fold(e.detail()));
            case DOMAIN -> Comparator.comparing(e -> SearchFold.fold(e.domainLabel()));
        };
        order = order.thenComparingLong(AuditLogEntry::id);
        return ascending ? order : order.reversed();
    }

    private static ApiError invalid() {
        return new ApiError(HttpStatus.BAD_REQUEST, "Tri inconnu", "Ce tri n'existe pas.");
    }
}
