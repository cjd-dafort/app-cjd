package mr.cjd.site.dashboard.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.SearchFold;
import org.springframework.http.HttpStatus;

/**
 * Filtres du journal (SPEC 011.1, FR-015 à FR-017), tous facultatifs et cumulés. Les jours sont ceux de Nouakchott,
 * bornes comprises ; {@code automatic} isole les activités sans personne.
 */
public record AuditLogFilter(
        LocalDate from, LocalDate to, UUID userId, boolean automatic, ActivityDomain domain, List<String> words) {

    static final int SEARCH_MAX = 100;
    static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");

    /** @throws ApiError 400 avec un message français si les filtres sont incohérents */
    public static AuditLogFilter of(
            LocalDate from, LocalDate to, UUID userId, boolean automatic, String domain, String search) {
        if (outOfBounds(from) || outOfBounds(to)) {
            throw invalid("Date invalide", "L'année doit être comprise entre 1900 et 9999.");
        }
        if (from != null && to != null && from.isAfter(to)) {
            throw invalid("Période invalide", "La date de début est après la date de fin.");
        }
        if (automatic && userId != null) {
            throw invalid("Filtre invalide", "Choisissez une personne ou les activités automatiques, pas les deux.");
        }
        if (search != null && search.length() > SEARCH_MAX) {
            throw invalid("Recherche trop longue", "La recherche fait au plus " + SEARCH_MAX + " caractères.");
        }
        // Caractères de contrôle : jamais dans le journal, et PostgreSQL refuse le caractère nul.
        var text = search == null ? null : search.replaceAll("\\p{Cntrl}", " ");
        return new AuditLogFilter(from, to, userId, automatic, domain(domain), SearchFold.words(text));
    }

    /** Au-delà, le calcul du lendemain ou la base échoueraient. */
    private static boolean outOfBounds(LocalDate day) {
        return day != null && (day.getYear() < 1900 || day.getYear() > 9999);
    }

    private static ActivityDomain domain(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return Arrays.stream(ActivityDomain.values())
                .filter(d -> d.name().equals(value))
                .findFirst()
                .orElseThrow(() -> invalid("Domaine inconnu", "Ce domaine d'activité n'existe pas."));
    }

    public Instant start() {
        return from == null ? null : from.atStartOfDay(ZONE).toInstant();
    }

    /** Borne exclue : le lendemain du dernier jour. */
    public Instant end() {
        return to == null ? null : to.plusDays(1).atStartOfDay(ZONE).toInstant();
    }

    /** « Caisse · du 24 nov. 2026 au 24 déc. 2026 · avec recherche » : le texte cherché n'y figure jamais (FR-021). */
    String describe() {
        var text = new StringBuilder(domain == null ? "tous les domaines" : domain.label()).append(" · ");
        if (from == null && to == null) {
            text.append("toute la période");
        } else if (to == null) {
            text.append("depuis le ").append(ActivityChange.day(from));
        } else if (from == null) {
            text.append("jusqu'au ").append(ActivityChange.day(to));
        } else {
            text.append("du ").append(ActivityChange.day(from)).append(" au ").append(ActivityChange.day(to));
        }
        return words.isEmpty()
                ? text.toString()
                : text.append(" · avec recherche").toString();
    }

    private static ApiError invalid(String title, String message) {
        return new ApiError(HttpStatus.BAD_REQUEST, title, message);
    }
}
