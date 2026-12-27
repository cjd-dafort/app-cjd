package mr.cjd.site.dashboard.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.SearchFold;
import mr.cjd.site.common.listing.ListExport;
import mr.cjd.site.common.listing.ListPdf;
import mr.cjd.site.common.listing.ListWorkbook;
import mr.cjd.site.dashboard.infra.AuditLogCsv;
import mr.cjd.site.dashboard.infra.AuditLogQueries;
import mr.cjd.site.dashboard.infra.AuditLogRetention;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Journal d'activité (SPEC 011.1) : consultation, recherche et export, pour les administrateurs. */
@Service
public class AuditLogService {

    public record AuditLogPage(
            List<AuditLogEntry> items, long total, int page, int size, Map<AuditLogTab, Long> tabs) {}

    public record Author(UUID id, String name) {}

    public record DomainChoice(ActivityDomain value, String label) {}

    /** Durées réellement appliquées, en mois (FR-014). */
    public record Retention(long generalMonths, long financeMonths) {}

    public record Filters(List<Author> authors, boolean automatic, List<DomainChoice> domains, Retention retention) {}

    public record Export(String fileName, byte[] content) {}

    public enum ExportFormat {
        EXCEL("Excel", "xlsx"),
        PDF("PDF", "pdf");

        private final String label;
        private final String extension;

        ExportFormat(String label, String extension) {
            this.label = label;
            this.extension = extension;
        }
    }

    private static final DateTimeFormatter STAMP =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").withZone(AuditLogFilter.ZONE);

    private final AuditLogQueries queries;
    private final AuditLogRetention retention;
    private final UserNames names;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final ListPdf pdf;
    private final TransactionTemplate writing;

    AuditLogService(
            AuditLogQueries queries,
            AuditLogRetention retention,
            UserNames names,
            ApplicationEventPublisher events,
            Clock clock,
            ListPdf pdf,
            PlatformTransactionManager transactions) {
        this.pdf = pdf;
        this.writing = new TransactionTemplate(transactions);
        this.queries = queries;
        this.retention = retention;
        this.names = names;
        this.events = events;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public AuditLogPage page(AuditLogFilter filter, AuditLogTab tab, AuditLogSort sort, int page, int size) {
        var criteria = criteria(filter, tab, null);
        var total = queries.count(criteria);
        List<AuditLogEntry> items;
        if (sort.key() == AuditLogSort.Key.AT) {
            items = entries(queries.page(criteria, sort.ascending(), page, size));
        } else {
            // Les noms et les phrases ne sont pas dans la table : le tri se fait en mémoire, borné.
            requireListable(total);
            items = entries(queries.all(criteria)).stream()
                    .sorted(sort.comparator())
                    .skip((long) page * size)
                    .limit(size)
                    .toList();
        }
        return new AuditLogPage(items, total, page, size, tabs(filter));
    }

    @Transactional(readOnly = true)
    public List<Long> ids(AuditLogFilter filter, AuditLogTab tab, AuditLogSort sort) {
        var criteria = criteria(filter, tab, null);
        if (sort.equals(AuditLogSort.NEWEST_FIRST)) {
            return queries.ids(criteria, ListExport.MAX_ROWS);
        }
        requireListable(queries.count(criteria));
        return entries(queries.all(criteria)).stream()
                .sorted(sort.comparator())
                .map(AuditLogEntry::id)
                .toList();
    }

    /**
     * Export Excel ou PDF de la liste ou de la sélection (SPEC 030, FR-014), dans l'ordre de l'écran. Le journal retient
     * le format et le nombre de lignes. Pas de transaction ici : le fichier s'écrit sans garder de connexion à la base.
     */
    public Export export(
            AuditLogFilter filter,
            AuditLogTab tab,
            AuditLogSort sort,
            Collection<Long> ids,
            ExportFormat format,
            UUID actor) {
        if (ids != null && (ids.size() > ListExport.MAX_ROWS || ids.stream().anyMatch(Objects::isNull))) {
            throw new ApiError(
                    HttpStatus.BAD_REQUEST, "Sélection invalide", "La sélection compte 10 000 lignes au plus.");
        }
        var criteria = criteria(filter, tab, ids);
        requireListable(queries.count(criteria));
        var entries = entries(queries.all(criteria)).stream()
                .sorted(sort.comparator())
                .toList();
        if (entries.isEmpty()) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT, "Rien à exporter", "Aucune ligne ne correspond aux filtres.");
        }
        var count = entries.size() + (entries.size() > 1 ? " lignes" : " ligne");
        var subtitle = count + (ids == null ? "" : " · sélection") + " · " + tab.label() + " · " + filter.describe();
        var list = list(subtitle, entries);
        var content = switch (format) {
            case EXCEL -> ListWorkbook.write(list);
            case PDF -> pdf.write(list);
        };
        var trace = new ActivityPerformed(
                        actor,
                        "audit-log.exported",
                        "AUDIT_LOG",
                        null,
                        "Journal d'activité exporté : " + count,
                        clock.instant())
                .withDetail(format.label + " · " + count + " · " + filter.describe());
        writing.executeWithoutResult(status -> events.publishEvent(trace));
        return new Export(fileName(format.extension), content);
    }

    /** Au-delà, le journal n'est ni exporté ni trié autrement que par date. */
    private static void requireListable(long count) {
        if (count > ListExport.MAX_ROWS) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Trop de lignes",
                    "Au-delà de 10 000 lignes, resserrez les filtres.");
        }
    }

    private static ListExport list(String subtitle, List<AuditLogEntry> entries) {
        return new ListExport(
                "Journal d'activité",
                subtitle,
                List.of(
                        new ListExport.Column("Date et heure", 18, ListExport.Type.TEXT),
                        new ListExport.Column("Personne", 20, ListExport.Type.TEXT),
                        new ListExport.Column("Action", 34, ListExport.Type.TEXT),
                        new ListExport.Column("Détail", 50, ListExport.Type.TEXT),
                        new ListExport.Column("Domaine", 14, ListExport.Type.TEXT)),
                entries.stream()
                        .map(e -> List.<Object>of(
                                STAMP.format(e.at()), e.actorName(), e.actionLabel(), e.detail(), e.domainLabel()))
                        .toList());
    }

    private String fileName(String extension) {
        return "journal-activite-" + LocalDate.ofInstant(clock.instant(), AuditLogFilter.ZONE) + "." + extension;
    }

    /** Compte de chaque onglet, avec les filtres de l'écran. */
    private Map<AuditLogTab, Long> tabs(AuditLogFilter filter) {
        var byAction = queries.countByAction(criteria(filter, AuditLogTab.ALL, null));
        var tabs = new EnumMap<AuditLogTab, Long>(AuditLogTab.class);
        for (var tab : AuditLogTab.values()) {
            tabs.put(
                    tab,
                    byAction.entrySet().stream()
                            .filter(e ->
                                    tab.contains(ActivityCatalog.of(e.getKey()).domain()))
                            .mapToLong(Map.Entry::getValue)
                            .sum());
        }
        return tabs;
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
        var entries = entries(queries.all(criteria(filter, AuditLogTab.ALL, null)));
        var count = entries.size() + (entries.size() > 1 ? " lignes" : " ligne");
        events.publishEvent(new ActivityPerformed(
                        actor,
                        "audit-log.exported",
                        "AUDIT_LOG",
                        null,
                        "Journal d'activité exporté : " + count,
                        clock.instant())
                .withDetail(count + " · " + filter.describe()));
        return new Export(fileName("csv"), AuditLogCsv.write(entries));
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
    private AuditLogQueries.Criteria criteria(AuditLogFilter filter, AuditLogTab tab, Collection<Long> ids) {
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
        return new AuditLogQueries.Criteria(
                start, end, filter.userId(), filter.automatic(), actions, other, words, tab.codes(), ids);
    }
}
