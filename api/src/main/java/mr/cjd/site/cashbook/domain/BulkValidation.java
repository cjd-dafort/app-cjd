package mr.cjd.site.cashbook.domain;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.cashbook.infra.CashAccountRepository;
import mr.cjd.site.cashbook.infra.TransactionQueries;
import mr.cjd.site.common.ApiError;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Validation de plusieurs dépenses (SPEC 011.2, R-07) : l'aperçu dit lesquelles peuvent l'être, la validation revérifie
 * tout. Une ligne qui demande une décision particulière est écartée et comptée, jamais confirmée d'office.
 */
@Service
public class BulkValidation {

    public static final int MAX = 500;

    public record Item(UUID id, Integer version) {}

    /**
     * Lignes écartées : pas une dépense à valider, écart de caisse (décision individuelle), saisie par la même personne,
     * solde insuffisant, modifiée entre-temps.
     */
    public record Skipped(int notPending, int countGap, int own, int negativeBalance, int changed) {}

    public record Preview(List<Item> items, long total, Skipped skipped) {}

    public record Result(int validated, Skipped skipped, List<Item> items) {}

    private final TransactionService service;
    private final TransactionQueries queries;
    private final CashAccountRepository accounts;
    private final ClosedMonths closedMonths;

    BulkValidation(
            TransactionService service,
            TransactionQueries queries,
            CashAccountRepository accounts,
            ClosedMonths closedMonths) {
        this.service = service;
        this.queries = queries;
        this.accounts = accounts;
        this.closedMonths = closedMonths;
    }

    @Transactional(readOnly = true)
    public Preview preview(TransactionQueries.Filter filter, UUID admin) {
        TransactionService.requireShortSearch(filter);
        if (filter.ids() == null || filter.ids().isEmpty()) {
            throw CashErrors.field("ids", "Choisissez au moins une opération");
        }
        var plan = plan(queries.candidates(filter), null, admin);
        if (plan.items().size() > MAX) {
            throw tooMany();
        }
        return plan;
    }

    @Transactional
    public Result validate(List<Item> items, UUID admin) {
        requireItems(items);
        // Avant de lire : une clôture en cours change ce qui peut être décidé.
        closedMonths.awaitClosing();
        var versions = new LinkedHashMap<UUID, Integer>();
        items.forEach(i -> versions.put(i.id(), i.version()));
        var filter = new TransactionQueries.Filter(
                null, null, null, null, null, null, null, null, Set.copyOf(versions.keySet()), null, null);
        // Un solde ne change plus entre sa lecture et la décision ; même ordre pour tous, donc sans interblocage.
        queries.candidates(filter).stream()
                .map(TransactionQueries.Candidate::accountId)
                .distinct()
                .sorted()
                .forEach(accounts::lock);
        var plan = plan(queries.candidates(filter), versions, admin);
        var validated = new ArrayList<Item>();
        try {
            for (var item : plan.items()) {
                // La nouvelle version sert à annuler (SPEC 011.3).
                var done = service.validate(item.id(), item.version(), Set.of(), admin);
                validated.add(new Item(done.getId(), done.getVersion()));
            }
        } catch (ApiError | OptimisticLockingFailureException e) {
            // Changée entre la lecture et l'écriture : la transaction entière est annulée.
            throw CashErrors.conflict("Une opération vient d'être modifiée : rien n'a été validé. Recommencez.");
        }
        return new Result(validated.size(), plan.skipped(), validated);
    }

    /** Annule une validation groupée (SPEC 011.3) : tout ou rien. */
    @Transactional
    public int undo(List<Item> items, UUID admin) {
        requireItems(items);
        closedMonths.awaitClosing();
        // Même ordre de verrouillage que la validation : sans interblocage.
        var filter = new TransactionQueries.Filter(
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                items.stream().map(Item::id).collect(Collectors.toSet()),
                null,
                null);
        queries.candidates(filter).stream()
                .map(TransactionQueries.Candidate::accountId)
                .distinct()
                .sorted()
                .forEach(accounts::lock);
        for (var item : items) {
            service.undoValidation(item.id(), item.version(), admin);
        }
        return items.size();
    }

    private static void requireItems(List<Item> items) {
        if (items == null
                || items.isEmpty()
                || items.stream().anyMatch(i -> i == null || i.id() == null || i.version() == null)) {
            throw CashErrors.field("items", "Choisissez au moins une opération");
        }
        if (items.size() > MAX) {
            throw tooMany();
        }
    }

    /** Trie les candidates, de la plus ancienne à la plus récente ; le solde diminue au fur et à mesure. */
    private Preview plan(List<TransactionQueries.Candidate> candidates, Map<UUID, Integer> versions, UUID admin) {
        var balances = new HashMap<>(queries.balances());
        var items = new ArrayList<Item>();
        long total = 0;
        int notPending = 0;
        int countGap = 0;
        int own = 0;
        int negative = 0;
        int changed = versions == null ? 0 : versions.size() - candidates.size();
        for (var c : candidates) {
            if (versions != null && !versions.get(c.id()).equals(c.version())) {
                changed++;
            } else if (c.status() != TransactionStatus.PENDING) {
                notPending++;
            } else if (c.countGap()) {
                countGap++;
            } else if (c.type() != TransactionType.EXPENSE) {
                notPending++;
            } else if (admin.equals(c.createdBy())) {
                own++;
            } else if (balances.getOrDefault(c.accountId(), 0L) < c.amount()) {
                negative++;
            } else {
                balances.merge(c.accountId(), -c.amount(), Long::sum);
                items.add(new Item(c.id(), c.version()));
                total += c.amount();
            }
        }
        return new Preview(items, total, new Skipped(notPending, countGap, own, negative, changed));
    }

    private static ApiError tooMany() {
        return new ApiError(
                HttpStatus.UNPROCESSABLE_CONTENT,
                "Trop de dépenses",
                "Validez au plus " + MAX + " dépenses à la fois : réduisez la sélection.");
    }
}
