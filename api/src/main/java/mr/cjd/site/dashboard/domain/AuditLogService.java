package mr.cjd.site.dashboard.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.SearchFold;
import mr.cjd.site.dashboard.infra.AuditLogCsv;
import mr.cjd.site.dashboard.infra.AuditLogQueries;
import mr.cjd.site.dashboard.infra.AuditLogRetention;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Journal d'activité (SPEC 011.1) : consultation, recherche et export, pour les administrateurs. */
@Service
public class AuditLogService {

    public record AuditLogPage(List<AuditLogEntry> items, long total, int page, int size) {}

    public record Author(UUID id, String name) {}

    public record DomainChoice(ActivityDomain value, String label) {}

    /** Durées réellement appliquées, en mois (FR-014). */
    public record Retention(long generalMonths, long financeMonths) {}

    public record Filters(List<Author> authors, boolean automatic, List<DomainChoice> domains, Retention retention) {}

    public record Export(String fileName, byte[] content) {}

    private final AuditLogQueries queries;
    private final AuditLogRetention retention;
    private final UserNames names;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    AuditLogService(
            AuditLogQueries queries,
            AuditLogRetention retention,
            UserNames names,
            ApplicationEventPublisher events,
            Clock clock) {
        this.queries = queries;
        this.retention = retention;
        this.names = names;
        this.events = events;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public AuditLogPage page(AuditLogFilter filter, int page, int size) {
        var criteria = criteria(filter);
        return new AuditLogPage(entries(queries.page(criteria, page, size)), queries.count(criteria), page, size);
    }

    @Transactional(readOnly = true)
    public Filters filters() {
        return new Filters(
                authors(),
                queries.hasAutomatic(),
                Arrays.stream(ActivityDomain.values())
                        .map(d -> new DomainChoice(d, d.label()))
                        .toList(),
                new Retention(retention.generalMonths(), retention.financeMonths()));
    }

    /** Personnes présentes dans le journal, comptes désactivés compris. */
    @Transactional(readOnly = true)
    public List<Author> authors() {
        return names.names(queries.authors()).entrySet().stream()
                .map(e -> new Author(e.getKey(), e.getValue()))
                .sorted(Comparator.comparing(Author::name, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    /**
     * Toutes les activités du filtre. L'export est inscrit au journal dans la même transaction, après la lecture : il ne
     * figure donc pas dans son propre fichier (FR-020, FR-021).
     */
    @Transactional
    public Export export(AuditLogFilter filter, UUID actor) {
        var entries = entries(queries.all(criteria(filter)));
        var count = entries.size() + (entries.size() > 1 ? " lignes" : " ligne");
        events.publishEvent(new ActivityPerformed(
                        actor,
                        "audit-log.exported",
                        "AUDIT_LOG",
                        null,
                        "Journal d'activité exporté : " + count,
                        clock.instant())
                .withDetail(count + " · " + filter.describe()));
        return new Export(
                "journal-activite-" + LocalDate.ofInstant(clock.instant(), AuditLogFilter.ZONE) + ".csv",
                AuditLogCsv.write(entries));
    }

    private List<AuditLogEntry> entries(List<AuditLogQueries.Row> rows) {
        var ids = new HashSet<UUID>();
        rows.stream().map(AuditLogQueries.Row::userId).filter(Objects::nonNull).forEach(ids::add);
        var known = ids.isEmpty() ? Map.<UUID, String>of() : names.names(ids);
        return rows.stream().map(row -> entry(row, known)).toList();
    }

    private static AuditLogEntry entry(AuditLogQueries.Row row, Map<UUID, String> known) {
        var activity = ActivityCatalog.of(row.action());
        return new AuditLogEntry(
                row.id(),
                DashboardService.author(row.userId(), known),
                row.label(),
                row.contentType(),
                activity.phrase(),
                row.detail() == null ? row.label() : row.detail(),
                row.changes(),
                activity.domain(),
                activity.domain().label(),
                row.at());
    }

    /**
     * Le nom de la personne et la phrase de l'action ne sont pas dans la table : chaque mot est d'abord cherché parmi les
     * noms et les phrases, puis la requête reçoit les identifiants et les codes trouvés (R-04).
     */
    private AuditLogQueries.Criteria criteria(AuditLogFilter filter) {
        Instant start = filter.start();
        Instant end = filter.end();
        var people = filter.words().isEmpty() ? Map.<UUID, String>of() : names.names(queries.authors());
        var words = filter.words().stream()
                .map(word -> new AuditLogQueries.Word(
                        word,
                        people.entrySet().stream()
                                .filter(e -> SearchFold.fold(e.getValue()).contains(word))
                                .map(Map.Entry::getKey)
                                .toList(),
                        ActivityCatalog.codesWithPhrase(phrase -> phrase.contains(word)),
                        SearchFold.fold(DashboardService.AUTOMATIC).contains(word)))
                .toList();
        var domain = filter.domain();
        boolean other = domain == ActivityDomain.OTHER;
        var actions = domain == null ? null : other ? ActivityCatalog.codes() : ActivityCatalog.codes(domain);
        return new AuditLogQueries.Criteria(start, end, filter.userId(), filter.automatic(), actions, other, words);
    }
}
