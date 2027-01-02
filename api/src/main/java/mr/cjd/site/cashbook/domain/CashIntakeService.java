package mr.cjd.site.cashbook.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.cashbook.api.CashIntake;
import mr.cjd.site.cashbook.infra.CashAccountRepository;
import mr.cjd.site.cashbook.infra.CashCategoryRepository;
import mr.cjd.site.cashbook.infra.CashTransactionRepository;
import mr.cjd.site.cashbook.infra.TransactionQueries;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Implémentation de {@link CashIntake} : toujours dans la transaction de l'appelant (SPEC 038, FR-002). */
@Service
@Transactional(propagation = Propagation.MANDATORY)
class CashIntakeService implements CashIntake {

    private static final int MAX_LABEL = 140;
    private static final int MAX_PAYEE = 100;

    private final CashTransactionRepository transactions;
    private final CashAccountRepository accounts;
    private final CashCategoryRepository categories;
    private final TransactionQueries queries;
    private final Clock clock;

    CashIntakeService(
            CashTransactionRepository transactions,
            CashAccountRepository accounts,
            CashCategoryRepository categories,
            TransactionQueries queries,
            Clock clock) {
        this.transactions = transactions;
        this.accounts = accounts;
        this.categories = categories;
        this.queries = queries;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public Set<String> expenseCategories() {
        return categories.findAll().stream()
                .filter(c -> c.getDirection() == CategoryDirection.EXPENSE && c.selectable())
                .map(CashCategory::getNameFr)
                .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    public UUID openMasrviAccount(UUID author) {
        return accounts.saveAndFlush(new CashAccount("Masrvi", AccountType.MASRVI, 0, author, clock.instant()))
                .getId();
    }

    @Override
    public void membershipFee(UUID accountId, Entry entry, UUID author) {
        record(accountId, entry, category(CategoryDirection.INCOME, "Adhésion"), author);
    }

    @Override
    public void donation(UUID accountId, Entry entry, UUID author) {
        record(accountId, entry, category(CategoryDirection.INCOME, "Don"), author);
    }

    @Override
    public void otherIncome(UUID accountId, Entry entry, UUID author) {
        record(accountId, entry, category(CategoryDirection.INCOME, "Autre"), author);
    }

    @Override
    public void expense(UUID accountId, String category, Entry entry, UUID author) {
        record(accountId, entry, category(CategoryDirection.EXPENSE, category), author);
    }

    @Override
    public UUID due(UUID accountId, LocalDate provisionalDate, long amount, String label, UUID dateGroup, UUID author) {
        var category = categories.findBySystemCode(CashCategory.DUE).orElseThrow();
        var fields = new CashTransaction.Fields(
                TransactionType.INCOME, provisionalDate, amount, accountId, null, category.getId(), label, null);
        return transactions
                .saveAndFlush(CashTransaction.recordImported(fields, true, dateGroup, author, clock.instant()))
                .getId();
    }

    @Override
    public long balance(UUID accountId) {
        return queries.balance(accountId);
    }

    private void record(UUID accountId, Entry entry, CashCategory category, UUID author) {
        var type =
                category.getDirection() == CategoryDirection.INCOME ? TransactionType.INCOME : TransactionType.EXPENSE;
        var fields = new CashTransaction.Fields(
                type,
                entry.date(),
                entry.amount(),
                accountId,
                null,
                category.getId(),
                abbreviate(entry.label(), MAX_LABEL),
                abbreviate(entry.payee(), MAX_PAYEE),
                entry.anonymousDonor(),
                false);
        transactions.saveAndFlush(CashTransaction.recordImported(fields, false, null, author, clock.instant()));
    }

    private CashCategory category(CategoryDirection direction, String nameFr) {

        return categories.findAll().stream()
                .filter(c -> c.getDirection() == direction && c.selectable())
                .filter(c -> c.getNameFr().equalsIgnoreCase(nameFr))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Catégorie absente ou désactivée : " + nameFr));
    }

    private static String abbreviate(String text, int max) {
        return text == null || text.length() <= max ? text : text.substring(0, max - 1) + "…";
    }
}
