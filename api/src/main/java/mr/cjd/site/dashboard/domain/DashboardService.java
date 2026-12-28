package mr.cjd.site.dashboard.domain;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.cards.api.CardTodoApi;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.cashbook.api.CashTodoApi;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.content.api.ContentTodoApi;
import mr.cjd.site.content.api.ContentTodoApi.ActionCounts;
import mr.cjd.site.content.api.ContentTodoApi.Kind;
import mr.cjd.site.content.api.ContentTodoApi.PendingContent;
import mr.cjd.site.content.api.FindingsApi;
import mr.cjd.site.dashboard.domain.TodoItem.Type;
import mr.cjd.site.dashboard.infra.AuditLogQueries;
import mr.cjd.site.members.api.DueFigures;
import mr.cjd.site.members.api.DuesTodoApi;
import mr.cjd.site.members.api.MemberDirectory;
import mr.cjd.site.messages.api.MessagesApi;
import mr.cjd.site.settings.api.SettingsApi;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tableau de bord (SPEC 011) : agrège en une seule réponse (FR-005) la liste « À faire », le fil d'activité et, pour
 * les rôles éditoriaux, les actions de l'année et les messages récents. Ce qu'un rôle ne doit pas voir n'est pas
 * calculé (research R-04) : l'API est la seule autorité, l'interface ne fait que présenter.
 */
@Service
public class DashboardService {

    /** Réponse agrégée ; les sections absentes sont omises du JSON. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Dashboard(
            String firstName, List<TodoItem> todo, List<ActivityEntry> activity, Tiles tiles, List<Account> accounts) {}

    /** Repères de la vue (SPEC 030, FR-007) ; un bloc hors de la portée du rôle est omis. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Tiles(Available available, Dues dues, Members members, ActionCounts actions) {}

    public record Available(long total, long monthIncome, long monthExpense) {}

    /** Encaissé et attendu à ce jour, exercice en cours. */
    public record Dues(Long collected, Long expected) {}

    public record Members(int active, long upToDate) {}

    public record Account(String name, long balance) {}

    static final int ACTIVITY_SIZE = 10;
    /** Auteur d'une entrée sans utilisateur (publication programmée, nettoyage des médias). */
    static final String AUTOMATIC = "Publication automatique";
    /** Auteur dont le compte n'existe plus. */
    static final String UNKNOWN = "Compte supprimé";

    private final ContentTodoApi content;
    private final FindingsApi findings;
    private final MessagesApi messages;
    private final SettingsApi settings;
    private final CashTodoApi cash;
    private final DuesTodoApi dues;
    private final CardTodoApi cards;
    private final CashFigures cashFigures;
    private final DueFigures dueFigures;
    private final MemberDirectory members;
    private final Clock clock;
    private final UserNames names;
    private final AuditLogQueries auditLog;

    DashboardService(
            ContentTodoApi content,
            FindingsApi findings,
            MessagesApi messages,
            SettingsApi settings,
            CashTodoApi cash,
            DuesTodoApi dues,
            CardTodoApi cards,
            CashFigures cashFigures,
            DueFigures dueFigures,
            MemberDirectory members,
            Clock clock,
            UserNames names,
            AuditLogQueries auditLog) {
        this.content = content;
        this.findings = findings;
        this.messages = messages;
        this.settings = settings;
        this.cash = cash;
        this.dues = dues;
        this.cards = cards;
        this.cashFigures = cashFigures;
        this.dueFigures = dueFigures;
        this.members = members;
        this.clock = clock;
        this.names = names;
        this.auditLog = auditLog;
    }

    @Transactional(readOnly = true)
    public Dashboard read(Viewer viewer) {
        var finance = viewer.admin() || viewer.treasurer();
        var figures = finance ? cashFigures.year(FiscalYear.of(LocalDate.now(clock)), LocalDate.now(clock)) : null;
        return new Dashboard(
                firstName(viewer.id()),
                todo(viewer),
                activity(ActivityScope.of(viewer)),
                tiles(viewer, figures),
                figures == null
                        ? null
                        : figures.accounts().stream()
                                .filter(CashFigures.AccountYear::active)
                                .map(a -> new Account(a.name(), a.closing()))
                                .toList());
    }

    private Tiles tiles(Viewer viewer, CashFigures.YearFigures figures) {
        var actions = viewer.editorial() ? content.actionCounts() : null;
        if (figures == null) {
            return new Tiles(null, null, null, actions);
        }
        var month = YearMonth.now(clock).toString();
        var current = figures.monthly().stream()
                .filter(m -> m.month().equals(month))
                .findFirst()
                .orElse(new CashFigures.MonthAmounts(month, 0, 0));
        var summary = dueFigures.summary(members.currentFiscalYear());
        var upToDate = summary.counts().stream()
                .filter(c -> c.status().equals("UP_TO_DATE"))
                .mapToLong(DueFigures.StatusCount::count)
                .sum();
        return new Tiles(
                new Available(
                        figures.accounts().stream()
                                .filter(CashFigures.AccountYear::active)
                                .mapToLong(CashFigures.AccountYear::closing)
                                .sum(),
                        current.income(),
                        current.expense()),
                summary.amountKnown() ? new Dues(summary.collected(), summary.expectedToDate()) : new Dues(null, null),
                new Members(summary.memberCount(), upToDate),
                actions);
    }

    /** Liste « À faire » filtrée par rôle (FR-001, research R-04). */
    List<TodoItem> todo(Viewer viewer) {
        var items = new ArrayList<TodoItem>();
        if (viewer.editorial()) {
            positive(items, TodoItem.count(Type.NEW_MESSAGES, messages.unreadCount()));
            byKind(items, Type.MISSING_ARABIC, content.missingArabic());
            byKind(
                    items,
                    Type.DRAFTS,
                    content.drafts().stream()
                            .filter(c -> viewer.admin() || (c.kind() != Kind.HERO && c.kind() != Kind.FINDINGS))
                            .toList());
        }
        if (viewer.admin()) {
            var labels = settings.labelsToComplete();
            if (!labels.isEmpty()) {
                items.add(
                        new TodoItem(Type.SETTINGS_TO_COMPLETE, null, labels.size(), first(labels), null, null, null));
            }
            positive(items, TodoItem.count(Type.FIGURES_TO_CONFIRM, findings.toConfirmCount()));
            var pending = cash.pendingExpenses();
            if (pending.count() > 0) {
                // « saisis par … » : les noms des auteurs, envoyés à l'administrateur seul.
                var authors = names.names(Set.copyOf(pending.authors()));
                items.add(new TodoItem(
                        Type.EXPENSES_TO_VALIDATE,
                        null,
                        pending.count(),
                        pending.authors().stream()
                                .map(authors::get)
                                .filter(Objects::nonNull)
                                .toList(),
                        null,
                        pending.amount(),
                        null));
            }
            cash.monthToClose()
                    .ifPresent(m -> items.add(new TodoItem(
                            Type.MONTH_TO_CLOSE, null, m.operations(), List.of(), null, m.gap(), m.month())));
            var numbers = missingDonationNumbers();
            if (!numbers.isEmpty()) {
                items.add(new TodoItem(Type.DONATION_NUMBERS, null, numbers.size(), numbers, null, null, null));
            }
        }
        if (viewer.treasurer()) {
            positive(items, TodoItem.count(Type.REJECTED_EXPENSES, cash.rejectedCount()));
            var late = dues.lateDues();
            if (late.count() > 0) {
                items.add(new TodoItem(
                        Type.LATE_DUES, null, late.count(), List.of(), null, late.amount(), late.fiscalYear()));
            }
        }
        if (viewer.admin() || viewer.treasurer()) {
            var behind = dues.duesToRemind();
            if (behind.count() > 0) {
                items.add(new TodoItem(
                        Type.DUES_TO_REMIND,
                        null,
                        behind.count(),
                        List.of(),
                        null,
                        behind.amount(),
                        behind.fiscalYear()));
            }
            positive(items, TodoItem.count(Type.CARDS_TO_GENERATE, cards.toGenerate()));
        }
        return items;
    }

    private List<String> missingDonationNumbers() {
        return Stream.of(Map.entry("BANKILY", "Bankily"), Map.entry("MASRVI", "Masrvi"))
                .filter(e -> settings.donationNumber(e.getKey()).isEmpty())
                .map(Map.Entry::getValue)
                .toList();
    }

    /** Les 10 dernières activités de la portée, de la plus récente à la plus ancienne (US2, FR-006). */
    List<ActivityEntry> activity(ActivityScope scope) {
        var rows = auditLog.recent(scope, ACTIVITY_SIZE);
        var known = names(rows);
        return rows.stream()
                .map(r -> new ActivityEntry(firstWord(author(r.userId(), known)), r.label(), r.contentType(), r.at()))
                .toList();
    }

    private String firstName(UUID id) {
        var name = names.names(List.of(id)).get(id);
        return name == null || name.isBlank() ? null : firstWord(name);
    }

    private Map<UUID, String> names(List<AuditLogQueries.Row> rows) {
        var ids = new HashSet<UUID>();
        rows.stream().map(AuditLogQueries.Row::userId).filter(Objects::nonNull).forEach(ids::add);
        return ids.isEmpty() ? Map.of() : names.names(ids);
    }

    static String author(UUID id, Map<UUID, String> known) {
        if (id == null) {
            return AUTOMATIC;
        }
        return known.getOrDefault(id, UNKNOWN);
    }

    /** Prénom : le premier mot du nom d'affichage ; les libellés de repli restent entiers. */
    static String firstWord(String name) {
        if (name.equals(AUTOMATIC) || name.equals(UNKNOWN)) {
            return name;
        }
        var trimmed = name.strip();
        int space = trimmed.indexOf(' ');
        return space < 0 ? trimmed : trimmed.substring(0, space);
    }

    private static void positive(List<TodoItem> items, TodoItem item) {
        if (item.count() > 0) {
            items.add(item);
        }
    }

    /** Un élément par sorte de contenu, pour que chaque lien mène à un seul écran (research R-03). */
    private static void byKind(List<TodoItem> items, Type type, List<PendingContent> contents) {
        var groups = new LinkedHashMap<Kind, List<PendingContent>>();
        for (var c : contents) {
            groups.computeIfAbsent(c.kind(), k -> new ArrayList<>()).add(c);
        }
        groups.forEach((kind, list) -> items.add(new TodoItem(
                type,
                kind.name(),
                list.size(),
                first(list.stream().map(PendingContent::title).toList()),
                list.size() == 1 ? list.get(0).id() : null,
                null,
                null)));
    }

    private static List<String> first(List<String> titles) {
        return List.copyOf(titles.subList(0, Math.min(TodoItem.TITLES_SHOWN, titles.size())));
    }
}
