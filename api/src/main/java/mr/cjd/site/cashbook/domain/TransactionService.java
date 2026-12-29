package mr.cjd.site.cashbook.domain;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.cashbook.infra.CashAccountRepository;
import mr.cjd.site.cashbook.infra.CashCategoryRepository;
import mr.cjd.site.cashbook.infra.CashReceiptRepository;
import mr.cjd.site.cashbook.infra.CashTransactionRepository;
import mr.cjd.site.cashbook.infra.ClosingQueries;
import mr.cjd.site.cashbook.infra.ReceiptBundle;
import mr.cjd.site.cashbook.infra.TransactionChanges;
import mr.cjd.site.cashbook.infra.TransactionQueries;
import mr.cjd.site.cashbook.infra.TransactionSheet;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.SearchFold;
import mr.cjd.site.common.listing.ListExport;
import mr.cjd.site.common.listing.ListPdf;
import mr.cjd.site.common.listing.ListWorkbook;
import mr.cjd.site.media.api.PrivateDocuments;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Opérations de caisse (US2 à US7) : saisie avec contrôle des règles et avertissements confirmables, justificatifs
 * privés, validation et rejet des dépenses, annulation par contre-passation, journal et export. Chaque action est inscrite
 * au journal d'activité, sans le contenu des justificatifs (FR-011).
 */
@Service
public class TransactionService {

    static final String TYPE = "CASH_TRANSACTION";
    static final String RECEIPTS_FOLDER = "receipts";
    private static final java.time.format.DateTimeFormatter DAY =
            java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy");
    /** Catégorie « Frais financiers » du jeu initial (V013_3), reprise pour les frais d'un transfert. */
    private static final UUID FEE_CATEGORY = UUID.fromString("00000000-0000-7013-8000-000000000010");

    private static final Logger LOG = LoggerFactory.getLogger(TransactionService.class);

    private final CashTransactionRepository transactions;
    private final CashAccountRepository accounts;
    private final CashCategoryRepository categories;
    private final CashReceiptRepository receipts;
    private final TransactionQueries queries;
    private final TransactionChanges changes;
    private final PrivateDocuments documents;
    private final UserNames names;
    private final ClosedMonths closedMonths;
    private final ClosingQueries closings;
    private final ListPdf pdf;
    private final ReceiptBundle bundle;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate writing;
    private final Clock clock;
    private final long validationThreshold;

    TransactionService(
            CashTransactionRepository transactions,
            CashAccountRepository accounts,
            CashCategoryRepository categories,
            CashReceiptRepository receipts,
            TransactionQueries queries,
            TransactionChanges changes,
            PrivateDocuments documents,
            UserNames names,
            ClosedMonths closedMonths,
            ClosingQueries closings,
            ListPdf pdf,
            ReceiptBundle bundle,
            ApplicationEventPublisher events,
            PlatformTransactionManager manager,
            Clock clock,
            @Value("${cjd.cashbook.validation-threshold}") long validationThreshold) {
        this.transactions = transactions;
        this.accounts = accounts;
        this.categories = categories;
        this.receipts = receipts;
        this.queries = queries;
        this.changes = changes;
        this.documents = documents;
        this.names = names;
        this.closedMonths = closedMonths;
        this.closings = closings;
        this.pdf = pdf;
        this.bundle = bundle;
        this.events = events;
        this.writing = new TransactionTemplate(manager);
        this.clock = clock;
        this.validationThreshold = validationThreshold;
    }

    /** Saisie brute reçue de l'écran ; le montant arrive en décimal pour refuser explicitement « 12,5 ». */
    public record Input(
            TransactionType type,
            LocalDate date,
            BigDecimal amount,
            UUID accountId,
            UUID targetAccountId,
            UUID categoryId,
            String label,
            String payee,
            UUID receiptId,
            Set<Warning> confirmedWarnings,
            Integer version,
            BigDecimal fee,
            Boolean donorAnonymous,
            Boolean donorNamePublic) {}

    /** Au-dessus de ce montant, une dépense attend un second administrateur (SPEC 035, FR-004). */
    public long validationThreshold() {
        return validationThreshold;
    }

    // ------------------------------------------------------------------ justificatifs

    @Transactional
    public CashReceipt upload(byte[] content, UUID author) {
        var stored = documents.store(RECEIPTS_FOLDER, content);
        return receipts.saveAndFlush(
                new CashReceipt(stored.key(), stored.contentType(), stored.size(), author, clock.instant()));
    }

    @Transactional(readOnly = true)
    public CashReceipt receipt(UUID id) {
        return receipts.findById(id).orElseThrow(() -> CashErrors.notFound("Justificatif"));
    }

    public java.io.InputStream readReceipt(CashReceipt receipt) {
        return documents.read(receipt.getStorageKey());
    }

    /** Passage nocturne : un justificatif jamais rattaché depuis plus de 24 h est supprimé (fichier puis ligne). */
    @Transactional
    public int purgeUnattachedReceipts(Duration age) {
        var old = receipts.findByTransactionIdIsNullAndReplacedFromIsNullAndUploadedAtBefore(
                clock.instant().minus(age));
        int deleted = 0;
        for (var receipt : old) {
            try {
                documents.delete(receipt.getStorageKey());
            } catch (RuntimeException e) {
                LOG.warn("Justificatif {} : fichier non supprimé, repris la nuit suivante", receipt.getId(), e);
                continue;
            }
            receipts.delete(receipt);
            deleted++;
        }
        return deleted;
    }

    // ------------------------------------------------------------------ saisie

    @Transactional
    public CashTransaction create(Input input, UUID author) {
        if (input.type() == null) {
            throw CashErrors.field("type", "Choisissez recette, dépense ou transfert");
        }
        var fields = check(input);
        var receipt = receiptFor(input.type(), input.receiptId(), author, null);
        var warnings = new ArrayList<Warning>();
        if (queries.duplicateExists(
                fields.type(),
                fields.date(),
                fields.amount(),
                fields.accountId(),
                fields.targetAccountId(),
                fields.label(),
                null)) {
            warnings.add(Warning.DUPLICATE);
        }
        requireConfirmed(warnings, input.confirmedWarnings());
        long fee = fee(input);
        requireFunds(fields, fee);
        var transaction =
                transactions.saveAndFlush(CashTransaction.record(fields, author, clock.instant(), validationThreshold));
        if (receipt != null) {
            receipt.attachTo(transaction.getId());
        }
        log(author, "cash.transaction.created", transaction, describe(transaction, recorded(transaction)));
        if (fee > 0) {
            recordFee(transaction, fee, author);
        }
        return transaction;
    }

    /** Modification d'une dépense non validée (en attente, refusée ou enregistrée) par son auteur. */
    @Transactional
    public CashTransaction edit(UUID id, Input input, UUID author) {
        var transaction = find(id);
        requirePresent(input.version());
        if (input.version() != transaction.getVersion()) {
            throw CashErrors.conflict(
                    "Cette opération vient d'être modifiée par quelqu'un d'autre. Rechargez la page.");
        }
        if ((transaction.getStatus() == TransactionStatus.VALIDATED && !transaction.recordedExpense())
                || transaction.getStatus() == TransactionStatus.CANCELLED) {
            throw CashErrors.conflict("Une opération validée ou annulée ne se modifie pas : annulez-la plutôt.");
        }
        closedMonths.requireEditable(transaction.getDate());
        var fields = check(new Input(
                transaction.getType(),
                input.date(),
                input.amount(),
                input.accountId(),
                input.targetAccountId(),
                input.categoryId(),
                input.label(),
                input.payee(),
                input.receiptId(),
                input.confirmedWarnings(),
                input.version(),
                null,
                null,
                null));
        // Le type est celui de l'opération en base, jamais celui envoyé par le client (revue de sécurité).
        var receipt = receiptFor(transaction.getType(), input.receiptId(), author, id);
        var warnings = new ArrayList<Warning>();
        if (queries.duplicateExists(
                fields.type(),
                fields.date(),
                fields.amount(),
                fields.accountId(),
                fields.targetAccountId(),
                fields.label(),
                id)) {
            warnings.add(Warning.DUPLICATE);
        }
        requireConfirmed(warnings, input.confirmedWarnings());
        // Une dépense enregistrée pèse déjà sur son compte : son ancien montant redevient disponible. En attente ou
        // refusée, elle ne pèse pas.
        boolean counted =
                transaction.recordedExpense() && transaction.getAccountId().equals(fields.accountId());
        requireFunds(fields, 0, counted ? transaction.getAmount() : 0);
        // Une seule date pour la modification, sa trace et le journal : l'historique les rapproche (FR-004).
        var now = clock.instant().truncatedTo(ChronoUnit.MICROS);
        var before = snapshot(transaction);
        var oldStatus = transaction.getStatus();
        var oldDate = transaction.getDate();
        long oldAmount = transaction.getAmount();
        transaction.edit(fields, author, now, validationThreshold);
        var after = snapshot(transaction);
        before.forEach((field, old) -> {
            if (!Objects.equals(old, after.get(field))) {
                changes.add(id, now, field, old, after.get(field));
            }
        });
        var previous = receipts.findByTransactionId(id).orElse(null);
        if (previous != null && (receipt == null || !previous.getId().equals(receipt.getId()))) {
            previous.detach(); // conservé : un justificatif remplacé n'est jamais purgé (V013_1)
            receipts.flush();
        }
        var previousReceipt = previous == null ? null : previous.getId();
        var newReceipt = receipt == null ? null : receipt.getId();
        if (!Objects.equals(previousReceipt, newReceipt)) {
            changes.add(id, now, "RECEIPT", null, null);
        }
        if (receipt != null) {
            receipt.attachTo(id);
        }
        transactions.flush();
        // Copie pour le journal (SPEC 011.1, R-03) : le bénéficiaire et le justificatif y sont cités sans valeur.
        var journal = ActivityChange.collect()
                .value("montant", ActivityChange.money(oldAmount), ActivityChange.money(transaction.getAmount()))
                .value("date", ActivityChange.day(oldDate), ActivityChange.day(transaction.getDate()))
                .value("compte", before.get("ACCOUNT"), after.get("ACCOUNT"))
                .value("catégorie", before.get("CATEGORY"), after.get("CATEGORY"))
                .value("libellé", before.get("LABEL"), after.get("LABEL"))
                .masked("bénéficiaire", before.get("PAYEE"), after.get("PAYEE"))
                .masked("justificatif", previousReceipt, newReceipt)
                .value("statut", statusName(oldStatus), statusName(transaction.getStatus()))
                .list();
        events.publishEvent(new ActivityPerformed(
                        author, "cash.transaction.updated", TYPE, id.toString(), describe(transaction, "modifiée"), now)
                .withDetail(detail(transaction))
                .withChanges(journal));
        return transaction;
    }

    private static String statusName(TransactionStatus status) {
        return switch (status) {
            case PENDING -> "À valider";
            case VALIDATED -> "Enregistrée";
            case REJECTED -> "Rejetée";
            case CANCELLED -> "Annulée";
        };
    }

    /** Valeurs affichables des champs tracés, figées au moment du changement (un compte renommé ne les change pas). */
    private Map<String, String> snapshot(CashTransaction t) {
        var values = new LinkedHashMap<String, String>();
        values.put("AMOUNT", Long.toString(t.getAmount()));
        values.put("DATE", t.getDate().toString());
        values.put("ACCOUNT", accountName(t.getAccountId()));
        values.put("CATEGORY", categoryName(t.getCategoryId()));
        values.put("LABEL", t.getLabel());
        values.put("PAYEE", t.getPayee());
        return values;
    }

    // ------------------------------------------------------------------ décisions

    @Transactional
    public CashTransaction validate(UUID id, Integer version, Set<Warning> confirmed, UUID admin) {
        closedMonths.awaitClosing();
        var transaction = find(id);
        requireVersion(transaction, version);
        // Deux validations simultanées sur un compte liraient le même solde et pourraient le rendre négatif.
        accounts.lock(transaction.getAccountId());
        if (transaction.getStatus() == TransactionStatus.PENDING
                && transaction.getType() == TransactionType.EXPENSE
                && !admin.equals(transaction.getCreatedBy())
                && queries.balance(transaction.getAccountId()) - transaction.getAmount() < 0) {
            requireConfirmed(List.of(Warning.NEGATIVE_BALANCE), confirmed);
        }
        transaction.validate(admin, clock.instant());
        transactions.flush();
        log(admin, "cash.transaction.validated", transaction, describe(transaction, "validée"));
        return transaction;
    }

    /** Annulation d'une validation toute récente (SPEC 011.3) ; refusée sur un mois clôturé. */
    @Transactional
    public CashTransaction undoValidation(UUID id, Integer version, UUID admin) {
        var transaction = find(id);
        requireVersion(transaction, version);
        closedMonths.requireEditable(transaction.getDate());
        accounts.lock(transaction.getAccountId());
        if (transaction.isCountGap()) {
            requireGapCanWaitAgain(transaction);
        }
        transaction.undoValidation(admin, clock.instant());
        transactions.flush();
        log(
                admin,
                "cash.transaction.validation_undone",
                transaction,
                describe(transaction, "remise à valider (validation annulée)"));
        return transaction;
    }

    /** Les règles d'un contrôle de caisse tiennent encore : un seul écart en attente, et pas de solde négatif. */
    private void requireGapCanWaitAgain(CashTransaction gap) {
        if (closings.pending(gap.getAccountId()).gap()) {
            throw CashErrors.conflict("Un autre écart de caisse attend déjà sur ce compte : traitez-le d'abord.");
        }
        if (gap.getType() == TransactionType.INCOME && queries.balance(gap.getAccountId()) - gap.getAmount() < 0) {
            throw CashErrors.conflict("Cet argent a déjà été dépensé : la validation ne peut plus être annulée.");
        }
    }

    @Transactional
    public CashTransaction reject(UUID id, String reason, Integer version, UUID admin) {
        closedMonths.awaitClosing();
        var transaction = find(id);
        requireVersion(transaction, version);
        var clean = reason(reason);
        transaction.reject(admin, clean, clock.instant());
        transactions.flush();
        log(admin, "cash.transaction.rejected", transaction, describe(transaction, "rejetée"));
        return transaction;
    }

    /** Annulation d'un refus tout récent (SPEC 013.8) ; refusée sur un mois clôturé. */
    @Transactional
    public CashTransaction undoRejection(UUID id, Integer version, UUID admin) {
        var transaction = find(id);
        requireVersion(transaction, version);
        closedMonths.requireEditable(transaction.getDate());
        if (transaction.isCountGap()) {
            requireGapCanWaitAgain(transaction);
        }
        transaction.undoRejection(admin, clock.instant());
        transactions.flush();
        log(
                admin,
                "cash.transaction.rejection_undone",
                transaction,
                describe(transaction, "remise à valider (refus annulé)"));
        return transaction;
    }

    /** Annulation par contre-passation (US7-1) ; renvoie l'originale. */
    @Transactional
    public CashTransaction cancel(UUID id, String reason, Integer version, UUID admin) {
        closedMonths.awaitClosing();
        var transaction = find(id);
        requireVersion(transaction, version);
        var clean = reason(reason);
        reverse(transaction, clean, admin);
        // Les frais suivent leur transfert (SPEC 013.5) ; refusés ou déjà annulés, ils ne pèsent plus.
        var fee = transactions.findByFeeOfId(id).orElse(null);
        if (fee != null && fee.getStatus() == TransactionStatus.PENDING) {
            throw CashErrors.conflict("Les frais de ce transfert attendent une validation : traitez-les d'abord.");
        }
        if (fee != null && fee.getStatus() == TransactionStatus.VALIDATED) {
            reverse(fee, clean, admin);
        }
        return transaction;
    }

    private void reverse(CashTransaction transaction, String reason, UUID admin) {
        var reversal = transaction.cancel(admin, reason, clock.instant(), LocalDate.now(clock));
        transactions.flush();
        transactions.saveAndFlush(reversal);
        log(admin, "cash.transaction.cancelled", transaction, describe(transaction, "annulée"));
        log(admin, "cash.transaction.created", reversal, describe(reversal, "enregistrée (contre-passation)"));
    }

    // ------------------------------------------------------------------ recettes de cotisation (SPEC 014)

    /**
     * Recette de cotisation (SPEC 014, FR-004) : seule voie de création d'une opération de catégorie système {@code DUE},
     * dans la transaction du paiement. Pas d'avertissement « doublon » : deux membres paient souvent le même montant le
     * même jour (research R1 bis de la SPEC 014).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public CashTransaction recordDue(UUID accountId, LocalDate date, long amount, String label, UUID author) {
        if (amount <= 0) {
            throw CashErrors.field("amount", CashErrors.AMOUNT);
        }
        if (date == null) {
            throw CashErrors.field("date", "Indiquez la date");
        }
        if (date.isAfter(LocalDate.now(clock))) {
            throw CashErrors.field("date", "La date ne peut pas être dans le futur");
        }
        closedMonths.requireOpen(date);
        var account = activeAccount("accountId", accountId);
        var category = categories
                .findBySystemCode(CashCategory.DUE)
                .orElseThrow(() -> new IllegalStateException("Catégorie système « Cotisation » absente"));
        var clean = text(label);
        if (clean == null) {
            throw CashErrors.field("label", "Saisissez un libellé");
        }
        if (clean.length() > 140) {
            clean = clean.substring(0, 139) + "…";
        }
        var fields = new CashTransaction.Fields(
                TransactionType.INCOME, date, amount, account.getId(), null, category.getId(), clean, null);
        var transaction =
                transactions.saveAndFlush(CashTransaction.record(fields, author, clock.instant(), validationThreshold));
        log(author, "cash.transaction.created", transaction, describe(transaction, "enregistrée"));
        return transaction;
    }

    /** Annulation d'une recette de cotisation par contre-passation (SPEC 014, US3-4), sans version : le module membres
     * a déjà contrôlé la demande. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void cancelDue(UUID id, String reason, UUID admin) {
        closedMonths.awaitClosing();
        var transaction = find(id);
        var category = transaction.getCategoryId() == null
                ? null
                : categories.findById(transaction.getCategoryId()).orElse(null);
        if (category == null || !CashCategory.DUE.equals(category.getSystemCode())) {
            throw CashErrors.conflict("Cette opération n'est pas une recette de cotisation.");
        }
        var clean = reason(reason);
        var reversal = transaction.cancel(admin, clean, clock.instant(), LocalDate.now(clock));
        transactions.flush();
        transactions.saveAndFlush(reversal);
        log(admin, "cash.transaction.cancelled", transaction, describe(transaction, "annulée"));
        log(admin, "cash.transaction.created", reversal, describe(reversal, "enregistrée (contre-passation)"));
    }

    // ------------------------------------------------------------------ écart de caisse (SPEC 013.3)

    /** Écart d'un contrôle : dépense s'il manque de l'argent, recette s'il y en a trop ; attend une validation. */
    @Transactional(propagation = Propagation.MANDATORY)
    public CashTransaction recordCountGap(UUID accountId, long gap, UUID author) {
        var code = gap < 0 ? CashCategory.COUNT_SHORTAGE : CashCategory.COUNT_SURPLUS;
        var category = categories
                .findBySystemCode(code)
                .orElseThrow(() -> new IllegalStateException("Catégorie système « Écart de caisse » absente"));
        var fields = new CashTransaction.Fields(
                gap < 0 ? TransactionType.EXPENSE : TransactionType.INCOME,
                LocalDate.now(clock),
                Math.abs(gap),
                accountId,
                null,
                category.getId(),
                "Écart de caisse",
                null);
        var transaction = transactions.saveAndFlush(CashTransaction.recordCountGap(fields, author, clock.instant()));
        log(author, "cash.transaction.created", transaction, describe(transaction, "à valider"));
        return transaction;
    }

    // ------------------------------------------------------------------ lecture

    /** L'opération est dans un mois clôturé : elle ne se modifie plus (SPEC 013.3, FR-004). */
    @Transactional(readOnly = true)
    public boolean inClosedMonth(CashTransaction transaction) {
        return closedMonths.contains(transaction.getDate());
    }

    @Transactional(readOnly = true)
    public CashTransaction find(UUID id) {
        return transactions.findById(id).orElseThrow(() -> CashErrors.notFound("Opération"));
    }

    /** Contre-passation d'une opération annulée ; null sinon. */
    @Transactional(readOnly = true)
    public CashTransaction reversalOf(UUID original) {
        return transactions.findByReversalOfId(original).orElse(null);
    }

    @Transactional(readOnly = true)
    public Map<Instant, List<TransactionChanges.Change>> changesOf(UUID id) {
        return changes.of(id);
    }

    /**
     * Série de justificatifs parcourable dans la visionneuse (SPEC 013.2, FR-002) : l'actuel d'abord, puis les versions
     * remplacées de la plus récente à la plus ancienne ; vide sans pièce.
     */
    @Transactional(readOnly = true)
    public java.util.List<CashReceipt> receiptSeriesOf(UUID transactionId) {
        var series = new java.util.ArrayList<CashReceipt>();
        receipts.findByTransactionId(transactionId).ifPresent(series::add);
        series.addAll(receipts.findByReplacedFromOrderByUploadedAtDesc(transactionId));
        return series;
    }

    @Transactional(readOnly = true)
    public CashReceipt receiptOf(UUID transactionId) {
        return receipts.findByTransactionId(transactionId).orElse(null);
    }

    @Transactional(readOnly = true)
    public TransactionQueries.Page journal(TransactionQueries.Filter filter, TransactionSort sort, int page, int size) {
        requireShortSearch(filter);
        return queries.journal(filter, sort, Math.max(0, page), Math.clamp(size, 1, 200), YearMonth.now(clock));
    }

    /** Identifiants de tout le résultat filtré, dans l'ordre de la liste, pour « Sélectionner les {n} » (SPEC 011.2, R-06). */
    @Transactional(readOnly = true)
    public List<UUID> ids(TransactionQueries.Filter filter, TransactionSort sort) {
        requireShortSearch(filter);
        var ids = queries.ids(filter, sort, ListExport.MAX_ROWS + 1);
        requireExportable(ids.size());
        return ids;
    }

    static void requireShortSearch(TransactionQueries.Filter filter) {
        if (filter.q() != null && filter.q().length() > 100) {
            throw CashErrors.field("q", "La recherche ne doit pas dépasser 100 caractères");
        }
    }

    private static void requireExportable(int rows) {
        if (rows > ListExport.MAX_ROWS) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT, "Liste trop longue", "Filtrez la liste : 10 000 lignes au plus.");
        }
    }

    @Transactional(readOnly = true)
    public List<TransactionQueries.HistoryEntry> history(UUID id) {
        return queries.history(id);
    }

    @Transactional(readOnly = true)
    public Map<UUID, String> names(Collection<UUID> ids) {
        return names.names(ids.stream().filter(java.util.Objects::nonNull).toList());
    }

    @Transactional(readOnly = true)
    public String accountName(UUID id) {
        return id == null
                ? null
                : accounts.findById(id).map(CashAccount::getName).orElse(null);
    }

    /** Rôle de l'auteur d'une opération (SPEC 013.8), ou null si le compte n'existe plus. */
    public String roleOf(UUID userId) {
        return names.roles(java.util.List.of(userId)).get(userId);
    }

    @Transactional(readOnly = true)
    public String categoryName(UUID id) {
        return id == null
                ? null
                : categories.findById(id).map(CashCategory::getNameFr).orElse(null);
    }

    /** Export CSV des opérations filtrées (US6-3), inscrit au journal d'activité. */
    @Transactional
    public byte[] export(TransactionQueries.Filter filter, UUID author) {
        var rows = queries.all(filter);
        var csv = mr.cjd.site.cashbook.infra.TransactionCsv.write(rows, names(TransactionQueries.users(rows)));
        events.publishEvent(new ActivityPerformed(
                        author,
                        "cash.export",
                        "CASH_EXPORT",
                        null,
                        "Export CSV de la caisse : " + rows.size() + " opération(s)",
                        clock.instant())
                .withDetail(rows.size() + (rows.size() > 1 ? " opérations" : " opération")));
        return csv;
    }

    /** Justificatifs de la sélection réunis, dans l'ordre des dates ; lecture de fichiers hors transaction. */
    public byte[] receiptsPdf(TransactionQueries.Filter filter, UUID author) {
        requireShortSearch(filter);
        var rows = queries.all(filter, TransactionSort.parse(null), ListExport.MAX_ROWS + 1);
        var files = rows.stream().filter(TransactionQueries.Row::hasReceipt).toList();
        if (files.isEmpty()) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT, "Aucun justificatif", "Aucun justificatif dans la sélection.");
        }
        if (files.size() > ReceiptBundle.MAX_FILES) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Sélection trop grande",
                    "Réduisez la sélection : " + ReceiptBundle.MAX_FILES + " justificatifs au plus par fichier.");
        }
        var found = files.stream()
                .sorted(Comparator.comparing(TransactionQueries.Row::date)
                        .thenComparing(TransactionQueries.Row::createdAt))
                .map(row -> receipt(row.receiptId()))
                .toList();
        if (found.stream().mapToLong(CashReceipt::getSize).sum() > ReceiptBundle.MAX_BYTES) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Sélection trop lourde",
                    "Réduisez la sélection : 100 Mo de justificatifs au plus par fichier.");
        }
        var content = bundle.merge(found);
        writing.executeWithoutResult(status -> events.publishEvent(new ActivityPerformed(
                        author,
                        "cash.export",
                        "CASH_EXPORT",
                        null,
                        "Justificatifs de la caisse réunis en PDF : " + files.size(),
                        clock.instant())
                .withDetail(files.size() + (files.size() > 1 ? " justificatifs" : " justificatif"))));
        return content;
    }

    public enum ExportFormat {
        EXCEL("Excel"),
        PDF("PDF");

        private final String label;

        ExportFormat(String label) {
            this.label = label;
        }
    }

    /**
     * Export de la liste ou de la sélection (SPEC 011.2, US4), dans l'ordre de l'écran. Le journal retient le format et
     * le nombre de lignes, jamais la recherche ni les données. Pas de transaction ici : le fichier s'écrit sans garder de
     * connexion à la base.
     */
    public byte[] export(TransactionQueries.Filter filter, TransactionSort sort, ExportFormat format, UUID author) {
        requireShortSearch(filter);
        var rows = queries.all(filter, sort, ListExport.MAX_ROWS + 1);
        requireExportable(rows.size());
        if (rows.isEmpty()) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT, "Rien à exporter", "Aucune opération ne correspond aux filtres.");
        }
        var file = switch (format) {
            case EXCEL -> ListWorkbook.write(TransactionSheet.workbook(rows, names(TransactionQueries.users(rows))));
            case PDF -> pdf.write(TransactionSheet.print(rows, describe(filter, rows.size())));
        };
        var count = rows.size() + (rows.size() > 1 ? " opérations" : " opération");
        var trace = new ActivityPerformed(
                        author,
                        "cash.export",
                        "CASH_EXPORT",
                        null,
                        "Export " + format.label + " de la caisse : " + count,
                        clock.instant())
                .withDetail(format.label + " · " + count);
        writing.executeWithoutResult(status -> events.publishEvent(trace));
        return file;
    }

    /** Sous-titre du PDF : filtres en clair, sans le texte cherché. */
    private String describe(TransactionQueries.Filter filter, int count) {
        var parts = new java.util.ArrayList<String>();
        parts.add(count + (count > 1 ? " opérations" : " opération"));
        if (filter.ids() != null) {
            parts.add("sélection");
        }
        if (filter.from() != null) {
            parts.add("du " + DAY.format(filter.from()));
        }
        if (filter.to() != null) {
            parts.add("au " + DAY.format(filter.to()));
        }
        if (filter.tab() != null && filter.tab() != TransactionTab.ALL) {
            parts.add(filter.tab().label());
        }
        if (filter.accountId() != null) {
            parts.add("compte " + accountName(filter.accountId()));
        }
        if (filter.categoryId() != null) {
            parts.add("catégorie " + categoryName(filter.categoryId()));
        }
        if (filter.type() != null
                || filter.status() != null
                || !SearchFold.words(filter.q()).isEmpty()) {
            parts.add("liste filtrée");
        }
        parts.add("imprimé le " + DAY.format(LocalDate.now(clock)));
        return String.join(" · ", parts);
    }

    // ------------------------------------------------------------------ règles de saisie

    /** Frais d'un transfert : facultatifs, entiers ; ignorés pour les autres types. */
    private static long fee(Input input) {
        if (input.type() != TransactionType.TRANSFER
                || input.fee() == null
                || input.fee().signum() == 0) {
            return 0;
        }
        try {
            return amount(input.fee());
        } catch (ApiError e) {
            throw CashErrors.field("fee", CashErrors.AMOUNT);
        }
    }

    /** Une dépense ou un transfert, frais compris, ne rend jamais le compte de départ négatif (FR-005). */
    private void requireFunds(CashTransaction.Fields fields, long fee) {
        requireFunds(fields, fee, 0);
    }

    private void requireFunds(CashTransaction.Fields fields, long fee, long alreadyCounted) {
        if (fields.type() == TransactionType.INCOME) {
            return;
        }
        // Même verrou que les validations : le solde lu est celui qui sera débité.
        accounts.lock(fields.accountId());
        long available = queries.balance(fields.accountId()) + alreadyCounted;
        if (fields.amount() > available || fee > available - fields.amount()) {
            throw CashErrors.field("amount", CashErrors.INSUFFICIENT_BALANCE);
        }
    }

    private void recordFee(CashTransaction transfer, long amount, UUID author) {
        var fields = new CashTransaction.Fields(
                TransactionType.EXPENSE,
                transfer.getDate(),
                amount,
                transfer.getAccountId(),
                null,
                FEE_CATEGORY,
                abbreviate("Frais — " + transfer.getLabel()),
                null);
        var fee = transactions.saveAndFlush(
                CashTransaction.recordFee(fields, transfer.getId(), author, clock.instant(), validationThreshold));
        log(author, "cash.transaction.created", fee, describe(fee, recorded(fee)));
    }

    private static String abbreviate(String label) {
        return label.length() <= 140 ? label : label.substring(0, 139) + "…";
    }

    private static String recorded(CashTransaction transaction) {
        return transaction.getStatus() == TransactionStatus.PENDING ? "à valider" : "enregistrée";
    }

    /** Contrôle les champs saisis (FR-002, US2-2, US2-3, US5-2) et renvoie les champs propres. */
    private CashTransaction.Fields check(Input input) {
        var type = input.type();
        long amount = amount(input.amount());
        if (input.date() == null) {
            throw CashErrors.field("date", "Indiquez la date");
        }
        if (input.date().isAfter(LocalDate.now(clock))) {
            throw CashErrors.field("date", "La date ne peut pas être dans le futur");
        }
        closedMonths.requireOpen(input.date());
        var account = activeAccount("accountId", input.accountId());
        UUID target = null;
        UUID category = null;
        if (type == TransactionType.TRANSFER) {
            if (input.targetAccountId() == null) {
                throw CashErrors.field("targetAccountId", "Choisissez le compte de destination");
            }
            if (input.targetAccountId().equals(account.getId())) {
                throw CashErrors.field(
                        "targetAccountId", "Le compte de destination doit être différent du compte source");
            }
            target = activeAccount("targetAccountId", input.targetAccountId()).getId();
        } else {
            if (input.categoryId() == null) {
                throw CashErrors.field("categoryId", "Choisissez une catégorie");
            }
            var found = categories
                    .findById(input.categoryId())
                    .orElseThrow(() -> CashErrors.field("categoryId", "Catégorie inconnue"));
            if (found.getDirection() != type.direction()) {
                throw CashErrors.field("categoryId", "Cette catégorie ne correspond pas au type d'opération");
            }
            if (CashCategory.DUE.equals(found.getSystemCode())) {
                throw CashErrors.field(
                        "categoryId", "Les cotisations s'enregistrent depuis le paiement d'un membre, pas ici");
            }
            if (found.getSystemCode() != null) {
                throw CashErrors.field("categoryId", "Un écart de caisse s'enregistre depuis le contrôle de caisse");
            }
            if (!found.isActive()) {
                throw CashErrors.field("categoryId", "Cette catégorie est désactivée");
            }
            category = found.getId();
        }
        var label = text(input.label());
        if (label == null) {
            throw CashErrors.field("label", "Saisissez un libellé");
        }
        if (label.length() > 140) {
            throw CashErrors.field("label", "Le libellé ne doit pas dépasser 140 caractères");
        }
        var payee = text(input.payee());
        if (type == TransactionType.TRANSFER) {
            payee = null;
        } else if (type == TransactionType.EXPENSE && payee == null) {
            throw CashErrors.field("payee", "Indiquez à qui la dépense a été payée");
        }
        if (payee != null && payee.length() > 100) {
            throw CashErrors.field("payee", "Ce champ ne doit pas dépasser 100 caractères");
        }
        if (type == TransactionType.EXPENSE && input.receiptId() == null) {
            throw CashErrors.field("receiptId", CashErrors.RECEIPT_REQUIRED);
        }
        boolean anonymous = Boolean.TRUE.equals(input.donorAnonymous());
        boolean namePublic = Boolean.TRUE.equals(input.donorNamePublic());
        requireDonorChoice(type, category, payee, anonymous, namePublic);
        return new CashTransaction.Fields(
                type, input.date(), amount, account.getId(), target, category, label, payee, anonymous, namePublic);
    }

    /** « Don anonyme » et « Nom cité » ne concernent qu'un don et s'excluent (SPEC 013.4, FR-001 à FR-003). */
    private static void requireDonorChoice(
            TransactionType type, UUID category, String payee, boolean anonymous, boolean namePublic) {
        if (!anonymous && !namePublic) {
            return;
        }
        var field = anonymous ? "donorAnonymous" : "donorNamePublic";
        if (type != TransactionType.INCOME || !CashFigures.DONATION_CATEGORY.equals(category)) {
            throw CashErrors.field(field, "Ce choix ne concerne que les dons");
        }
        if (anonymous && namePublic) {
            throw CashErrors.field(field, "Un don anonyme ne peut pas citer de nom");
        }
        if (anonymous && payee != null) {
            throw CashErrors.field("payee", "Un don anonyme ne porte pas de nom");
        }
        if (namePublic && payee == null) {
            throw CashErrors.field("payee", "Indiquez le nom du donateur");
        }
    }

    private static long amount(BigDecimal amount) {
        if (amount == null
                || amount.signum() <= 0
                || amount.stripTrailingZeros().scale() > 0) {
            throw CashErrors.field("amount", CashErrors.AMOUNT);
        }
        try {
            return amount.longValueExact();
        } catch (ArithmeticException e) {
            throw CashErrors.field("amount", CashErrors.AMOUNT);
        }
    }

    private CashAccount activeAccount(String field, UUID id) {
        if (id == null) {
            throw CashErrors.field(field, "Choisissez un compte");
        }
        var account = accounts.findById(id).orElseThrow(() -> CashErrors.field(field, "Compte inconnu"));
        if (!account.isActive()) {
            throw CashErrors.field(field, "Ce compte est désactivé : aucune saisie possible");
        }
        return account;
    }

    /** Justificatif joint ; seule la personne qui l'a envoyé peut le joindre (revue de sécurité). */
    private CashReceipt receiptFor(TransactionType type, UUID receiptId, UUID author, UUID editing) {
        if (receiptId == null) {
            return null;
        }
        var receipt = receipts.findById(receiptId)
                .orElseThrow(() -> CashErrors.field("receiptId", "Justificatif introuvable : renvoyez le fichier"));
        var alreadyHere = editing != null && editing.equals(receipt.getTransactionId());
        if (!receipt.isUploadedBy(author) && !alreadyHere) {
            throw CashErrors.field("receiptId", "Justificatif introuvable : renvoyez le fichier");
        }
        return receipt;
    }

    private static void requireConfirmed(List<Warning> warnings, Set<Warning> confirmed) {
        var missing = warnings.stream()
                .filter(w -> confirmed == null || !confirmed.contains(w))
                .toList();
        if (!missing.isEmpty()) {
            throw new ApiError(
                            HttpStatus.CONFLICT,
                            "Confirmation demandée",
                            missing.getFirst().message())
                    .with(
                            "warnings",
                            missing.stream()
                                    .map(w -> Map.of("code", w.name(), "message", w.message()))
                                    .toList());
        }
    }

    /**
     * Version obligatoire (revue de sécurité, décision du 2026-12-02) : une décision ou une modification porte sur la
     * version que la personne a vue ; sans elle, un montant changé entre-temps serait validé sans avoir été lu.
     */
    private static void requirePresent(Integer version) {
        if (version == null) {
            throw CashErrors.field("version", "Version de l'opération manquante : rechargez-la avant d'agir.");
        }
    }

    private static void requireVersion(CashTransaction transaction, Integer version) {
        requirePresent(version);
        if (version != transaction.getVersion()) {
            throw transaction.getStatus() == TransactionStatus.PENDING
                    ? CashErrors.conflict("Cette opération vient d'être modifiée. Rechargez-la avant de décider.")
                    : CashErrors.alreadyHandled();
        }
    }

    private static String reason(String reason) {
        var clean = text(reason);
        if (clean == null) {
            throw CashErrors.field("reason", "Indiquez le motif");
        }
        if (clean.length() > 500) {
            throw CashErrors.field("reason", "Le motif ne doit pas dépasser 500 caractères");
        }
        return clean;
    }

    private static String text(String value) {
        if (value == null) {
            return null;
        }
        var clean = value.strip();
        return clean.isEmpty() ? null : clean;
    }

    private static String describe(CashTransaction t, String what) {
        return kind(t.getType()) + " " + what + " : " + t.getAmount() + " MRU, " + t.getLabel();
    }

    private void log(UUID author, String action, CashTransaction transaction, String label) {
        events.publishEvent(
                new ActivityPerformed(author, action, TYPE, transaction.getId().toString(), label, clock.instant())
                        .withDetail(detail(transaction)));
    }

    /**
     * Objet affiché au journal d'activité (SPEC 011.1) : « Dépense · Cahiers · −1 500 MRU ». Signe de l'écran de la
     * caisse : inversé pour une contre-passation, absent pour un transfert.
     */
    private static String detail(CashTransaction t) {
        boolean leaves = (t.getType() == TransactionType.EXPENSE) != (t.getReversalOfId() != null);
        var sign = t.getType() == TransactionType.TRANSFER ? "" : leaves ? "−" : "+";
        return kind(t.getType()) + " · " + t.getLabel() + " · " + sign + ActivityChange.money(t.getAmount());
    }

    private static String kind(TransactionType type) {
        return switch (type) {
            case INCOME -> "Recette";
            case EXPENSE -> "Dépense";
            case TRANSFER -> "Transfert";
        };
    }
}
