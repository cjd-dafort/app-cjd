package mr.cjd.site.dashboard.domain;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.cashbook.api.CashTodoApi;
import mr.cjd.site.content.api.ContentTodoApi;
import mr.cjd.site.content.api.ContentTodoApi.ActionSummary;
import mr.cjd.site.content.api.ContentTodoApi.Kind;
import mr.cjd.site.content.api.ContentTodoApi.PendingContent;
import mr.cjd.site.content.api.FindingsApi;
import mr.cjd.site.dashboard.domain.TodoItem.Type;
import mr.cjd.site.dashboard.infra.AuditLogQueries;
import mr.cjd.site.members.api.DuesTodoApi;
import mr.cjd.site.messages.api.MessagesApi;
import mr.cjd.site.messages.api.MessagesApi.RecentMessage;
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
            String firstName,
            List<TodoItem> todo,
            List<ActivityEntry> activity,
            String schoolYear,
            List<ActionSummary> actions,
            List<RecentMessage> recentMessages) {}

    static final int ACTIVITY_SIZE = 10;
    static final int ACTIONS_SIZE = 8;
    static final int MESSAGES_SIZE = 3;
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
    private final UserNames names;
    private final AuditLogQueries auditLog;

    DashboardService(
            ContentTodoApi content,
            FindingsApi findings,
            MessagesApi messages,
            SettingsApi settings,
            CashTodoApi cash,
            DuesTodoApi dues,
            UserNames names,
            AuditLogQueries auditLog) {
        this.content = content;
        this.findings = findings;
        this.messages = messages;
        this.settings = settings;
        this.cash = cash;
        this.dues = dues;
        this.names = names;
        this.auditLog = auditLog;
    }

    @Transactional(readOnly = true)
    public Dashboard read(Viewer viewer) {
        var editorial = viewer.editorial();
        return new Dashboard(
                firstName(viewer.id()),
                todo(viewer),
                activity(ActivityScope.of(viewer)),
                editorial ? content.currentSchoolYear() : null,
                editorial ? content.currentYearActions(ACTIONS_SIZE) : null,
                editorial ? messages.recent(MESSAGES_SIZE) : null);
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
                items.add(new TodoItem(
                        Type.EXPENSES_TO_VALIDATE, null, pending.count(), List.of(), null, pending.amount(), null));
            }
        }
        if (viewer.treasurer()) {
            positive(items, TodoItem.count(Type.REJECTED_EXPENSES, cash.rejectedCount()));
            var late = dues.lateDues();
            if (late.count() > 0) {
                items.add(new TodoItem(Type.LATE_DUES, null, late.count(), List.of(), null, null, late.fiscalYear()));
            }
        }
        return items;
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
