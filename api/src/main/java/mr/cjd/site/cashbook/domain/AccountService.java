package mr.cjd.site.cashbook.domain;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.cashbook.infra.CashAccountRepository;
import mr.cjd.site.cashbook.infra.CashCountRepository;
import mr.cjd.site.cashbook.infra.CashTransactionRepository;
import mr.cjd.site.cashbook.infra.ClosingQueries;
import mr.cjd.site.cashbook.infra.TransactionQueries;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.settings.api.SettingsApi;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Comptes de trésorerie (US1, FR-001, FR-016) : création, renommage, (dés)activation, suppression sans opération. */
@Service
public class AccountService {

    static final String TYPE = "CASH_ACCOUNT";

    private final CashAccountRepository accounts;
    private final CashTransactionRepository transactions;
    private final TransactionQueries queries;
    private final CashCountRepository counts;
    private final ClosingQueries closings;
    private final SettingsApi settings;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    AccountService(
            CashAccountRepository accounts,
            CashTransactionRepository transactions,
            TransactionQueries queries,
            CashCountRepository counts,
            ClosingQueries closings,
            SettingsApi settings,
            ApplicationEventPublisher events,
            Clock clock) {
        this.accounts = accounts;
        this.transactions = transactions;
        this.queries = queries;
        this.counts = counts;
        this.closings = closings;
        this.settings = settings;
        this.events = events;
        this.clock = clock;
    }

    /** Un compte tel qu'affiché : son solde calculé et, pour Bankily ou Masrvi, le numéro des paramètres. */
    public record AccountView(CashAccount account, long balance, boolean hasTransactions, String settingsNumber) {}

    public record Overview(
            List<AccountView> accounts, long total, int pendingCount, long pendingAmount, FiscalYear fiscalYear) {}

    @Transactional(readOnly = true)
    public Overview overview() {
        var balances = queries.balances();
        var views = accounts.findAllByOrderByCreatedAtAsc().stream()
                .map(a -> view(a, balances))
                .toList();
        long total = views.stream()
                .filter(v -> v.account().isActive())
                .mapToLong(AccountView::balance)
                .sum();
        var pending = queries.pending();
        return new Overview(
                views, total, pending.count(), pending.amount(), FiscalYear.of(java.time.LocalDate.now(clock)));
    }

    @Transactional
    public AccountView create(String name, AccountType type, Long openingBalance, UUID author) {
        var cleanName = name(name);
        if (type == null) {
            throw CashErrors.field("type", "Choisissez le type du compte");
        }
        long opening = opening(openingBalance);
        if (accounts.nameTaken(cleanName, null)) {
            throw nameTaken();
        }
        var account = accounts.saveAndFlush(new CashAccount(cleanName, type, opening, author, clock.instant()));
        log(
                author,
                "cash.account.created",
                account,
                "Compte créé : " + cleanName + " (" + opening + " MRU)",
                cleanName + " · " + ActivityChange.money(opening),
                List.of());
        return view(account, queries.balances());
    }

    @Transactional
    public AccountView update(UUID id, String name, Boolean active, Long openingBalance, Integer version, UUID author) {
        var account = find(id);
        if (version != null && version != account.getVersion()) {
            throw CashErrors.conflict("Ce compte vient d'être modifié par quelqu'un d'autre. Rechargez la page.");
        }
        var now = clock.instant();
        var oldName = account.getName();
        long oldOpening = account.getOpeningBalance();
        boolean wasActive = account.isActive();
        if (name != null) {
            var cleanName = name(name);
            if (accounts.nameTaken(cleanName, id)) {
                throw nameTaken();
            }
            account.rename(cleanName, author, now);
        }
        if (openingBalance != null) {
            account.changeOpeningBalance(opening(openingBalance), used(account), author, now);
        }
        boolean statusChanged = active != null && active != wasActive;
        if (statusChanged) {
            account.activate(active, author, now);
        }
        // Une activité par enregistrement : elle cite tous les champs changés (SPEC 011.1, FR-002).
        var changes = ActivityChange.collect()
                .value("nom", oldName, account.getName())
                .value(
                        "solde d'ouverture",
                        ActivityChange.money(oldOpening),
                        ActivityChange.money(account.getOpeningBalance()))
                .value("statut", statusLabel(wasActive), statusLabel(account.isActive()))
                .list();
        if (statusChanged) {
            log(
                    author,
                    active ? "cash.account.activated" : "cash.account.deactivated",
                    account,
                    (active ? "Compte réactivé : " : "Compte désactivé : ") + account.getName(),
                    account.getName(),
                    changes);
        } else {
            log(
                    author,
                    "cash.account.updated",
                    account,
                    "Compte modifié : " + account.getName(),
                    account.getName(),
                    changes);
        }
        accounts.flush();
        return view(account, queries.balances());
    }

    /** Un compte qui a des opérations ne se supprime pas : il se désactive (US1-4). */
    @Transactional
    public void delete(UUID id, UUID author) {
        var account = find(id);
        if (used(account)) {
            throw CashErrors.conflict("Ce compte a des opérations, un contrôle ou une clôture : désactivez-le plutôt.");
        }
        accounts.delete(account);
        log(
                author,
                "cash.account.deleted",
                account,
                "Compte supprimé : " + account.getName(),
                account.getName(),
                List.of());
    }

    /** Opération, contrôle de caisse ou clôture faite depuis sa création : solde d'ouverture figé (SPEC 013.3). */
    private boolean used(CashAccount account) {
        return transactions.usesAccount(account.getId())
                || counts.existsByAccountId(account.getId())
                || closings.last()
                        .filter(c -> !account.getCreatedAt().isAfter(c.closedAt()))
                        .isPresent();
    }

    CashAccount find(UUID id) {
        return accounts.findById(id).orElseThrow(() -> CashErrors.notFound("Compte"));
    }

    private AccountView view(CashAccount account, Map<UUID, Long> balances) {
        String number = null;
        if (account.getType() == AccountType.BANKILY || account.getType() == AccountType.MASRVI) {
            number = settings.donationNumber(account.getType().name()).orElse(null);
        }
        return new AccountView(
                account, balances.getOrDefault(account.getId(), account.getOpeningBalance()), used(account), number);
    }

    private static String name(String name) {
        var clean = name == null ? "" : name.strip();
        if (clean.isEmpty()) {
            throw CashErrors.field("name", "Saisissez le nom du compte");
        }
        if (clean.length() > 60) {
            throw CashErrors.field("name", "Le nom ne doit pas dépasser 60 caractères");
        }
        return clean;
    }

    private static long opening(Long openingBalance) {
        if (openingBalance == null || openingBalance < 0) {
            throw CashErrors.field(
                    "openingBalance", "Le solde d'ouverture doit être un nombre entier de MRU, 0 ou plus");
        }
        return openingBalance;
    }

    private static ApiError nameTaken() {
        return new ApiError(HttpStatus.CONFLICT, "Nom déjà utilisé", "Un compte porte déjà ce nom.");
    }

    private void log(
            UUID author,
            String action,
            CashAccount account,
            String label,
            String detail,
            List<ActivityChange> changes) {
        events.publishEvent(
                new ActivityPerformed(author, action, TYPE, account.getId().toString(), label, clock.instant())
                        .withDetail(detail)
                        .withChanges(changes));
    }

    private static String statusLabel(boolean active) {
        return active ? "actif" : "désactivé";
    }
}
