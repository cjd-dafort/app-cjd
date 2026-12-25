package mr.cjd.site.cashbook.domain;

import java.time.Clock;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.infra.CashCategoryRepository;
import mr.cjd.site.cashbook.infra.CashTransactionRepository;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Catégories d'opérations (FR-009) : liste modifiable par l'administrateur ; une catégorie utilisée se désactive. */
@Service
public class CategoryService {

    static final String TYPE = "CASH_CATEGORY";

    private final CashCategoryRepository categories;
    private final CashTransactionRepository transactions;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    CategoryService(
            CashCategoryRepository categories,
            CashTransactionRepository transactions,
            ApplicationEventPublisher events,
            Clock clock) {
        this.categories = categories;
        this.transactions = transactions;
        this.events = events;
        this.clock = clock;
    }

    public record CategoryView(CashCategory category, boolean used) {}

    @Transactional(readOnly = true)
    public List<CategoryView> list() {
        return categories.findAllByOrderByDirectionAscNameFrAsc().stream()
                .map(c -> new CategoryView(c, transactions.usesCategory(c.getId())))
                .toList();
    }

    @Transactional
    public CategoryView create(String nameFr, String nameAr, CategoryDirection direction, UUID author) {
        if (direction == null) {
            throw CashErrors.field("direction", "Choisissez recette ou dépense");
        }
        var fr = name("nameFr", nameFr);
        var ar = name("nameAr", nameAr);
        if (categories.nameTaken(direction, fr, null)) {
            throw nameTaken();
        }
        var category = categories.saveAndFlush(new CashCategory(fr, ar, direction, author, clock.instant()));
        log(author, "cash.category.created", category, "Catégorie créée : " + fr, fr, List.of());
        return new CategoryView(category, false);
    }

    @Transactional
    public CategoryView update(UUID id, String nameFr, String nameAr, Boolean active, UUID author) {
        var category = categories.findById(id).orElseThrow(() -> CashErrors.notFound("Catégorie"));
        if (category.getSystemCode() != null) {
            throw CashErrors.conflict("Cette catégorie est réservée aux cotisations : elle ne se modifie pas ici.");
        }
        var now = clock.instant();
        var fr = nameFr == null ? null : name("nameFr", nameFr);
        var ar = nameAr == null ? null : name("nameAr", nameAr);
        if (fr != null && categories.nameTaken(category.getDirection(), fr, id)) {
            throw nameTaken();
        }
        var oldFr = category.getNameFr();
        var oldAr = category.getNameAr();
        boolean wasActive = category.isActive();
        if (fr != null || ar != null) {
            category.rename(fr, ar, author, now);
        }
        if (active != null && active != category.isActive()) {
            category.activate(active, author, now);
        }
        categories.flush();
        log(
                author,
                "cash.category.updated",
                category,
                "Catégorie modifiée : " + category.getNameFr(),
                category.getNameFr(),
                ActivityChange.collect()
                        .value("nom", oldFr, category.getNameFr())
                        .value("nom arabe", oldAr, category.getNameAr())
                        .value("statut", statusLabel(wasActive), statusLabel(category.isActive()))
                        .list());
        return new CategoryView(category, transactions.usesCategory(id));
    }

    @Transactional
    public void delete(UUID id, UUID author) {
        var category = categories.findById(id).orElseThrow(() -> CashErrors.notFound("Catégorie"));
        if (category.getSystemCode() != null || transactions.usesCategory(id)) {
            throw CashErrors.conflict("Catégorie utilisée : désactivez-la plutôt.");
        }
        categories.delete(category);
        log(
                author,
                "cash.category.deleted",
                category,
                "Catégorie supprimée : " + category.getNameFr(),
                category.getNameFr(),
                List.of());
    }

    private static String name(String field, String value) {
        var clean = value == null ? "" : value.strip();
        if (clean.isEmpty()) {
            throw CashErrors.field(field, "Saisissez le nom de la catégorie");
        }
        if (clean.length() > 60) {
            throw CashErrors.field(field, "Le nom ne doit pas dépasser 60 caractères");
        }
        return clean;
    }

    private static ApiError nameTaken() {
        return new ApiError(HttpStatus.CONFLICT, "Nom déjà utilisé", "Une catégorie de ce sens porte déjà ce nom.");
    }

    private void log(
            UUID author,
            String action,
            CashCategory category,
            String label,
            String detail,
            List<ActivityChange> changes) {
        events.publishEvent(
                new ActivityPerformed(author, action, TYPE, category.getId().toString(), label, clock.instant())
                        .withDetail(detail)
                        .withChanges(changes));
    }

    private static String statusLabel(boolean active) {
        return active ? "active" : "désactivée";
    }
}
