package mr.cjd.site.cashbook.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.api.DueDateConfirmed;
import mr.cjd.site.cashbook.infra.CashReceiptRepository;
import mr.cjd.site.cashbook.infra.CashTransactionRepository;
import mr.cjd.site.cashbook.infra.TransactionChanges;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Compléments des opérations reprises (SPEC 038, US5) : la vraie date d'un versement, une seule fois, et un justificatif
 * pour une opération qui n'en a pas. Tout le reste d'une opération validée demeure immuable (SPEC 013, FR-006).
 */
@Service
public class ImportedOperations {

    private static final LocalDate OLDEST = LocalDate.of(2000, 9, 1);

    private final CashTransactionRepository transactions;
    private final CashReceiptRepository receipts;
    private final TransactionChanges changes;
    private final ClosedMonths closedMonths;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    ImportedOperations(
            CashTransactionRepository transactions,
            CashReceiptRepository receipts,
            TransactionChanges changes,
            ClosedMonths closedMonths,
            ApplicationEventPublisher events,
            Clock clock) {
        this.transactions = transactions;
        this.receipts = receipts;
        this.changes = changes;
        this.closedMonths = closedMonths;
        this.events = events;
        this.clock = clock;
    }

    /** Toutes les parts du versement de cette opération, elle comprise, dans l'ordre de leur numéro. */
    @Transactional(readOnly = true)
    public List<CashTransaction> parts(CashTransaction transaction) {
        return transaction.getDateGroupId() == null
                ? List.of(transaction)
                : transactions.findByDateGroupIdOrderByNumberYearAscNumberSeqAsc(transaction.getDateGroupId());
    }

    /** Donne sa vraie date à un versement repris ; vaut pour toutes ses parts encore à dater (FR-023). */
    @Transactional
    public CashTransaction confirmDate(UUID id, LocalDate date, Integer version, UUID user) {
        closedMonths.awaitClosing();
        transactions.lockWithParts(id);
        var transaction = find(id);
        if (!transaction.awaitsDate()) {
            throw CashErrors.conflict("La date de cette opération ne se modifie pas.")
                    .with("code", "DATE_NOT_PENDING");
        }
        if (version == null) {
            throw CashErrors.field("version", "Version de l'opération manquante : rechargez-la avant d'agir.");
        }
        if (version != transaction.getVersion()) {
            throw CashErrors.alreadyHandled();
        }
        if (date == null) {
            throw CashErrors.field("date", "Indiquez la date");
        }
        if (date.isAfter(LocalDate.now(clock))) {
            throw CashErrors.field("date", "La date ne peut pas être dans le futur");
        }
        if (date.isBefore(OLDEST)) {
            throw CashErrors.field("date", "La date est trop ancienne");
        }
        if (closedMonths.contains(date)) {
            throw CashErrors.conflict("Le mois de cette date est clôturé : aucune opération ne peut y entrer.")
                    .with("code", "MONTH_CLOSED");
        }
        var now = clock.instant().truncatedTo(ChronoUnit.MICROS);
        var pending =
                parts(transaction).stream().filter(CashTransaction::awaitsDate).toList();
        for (var part : pending) {
            var provisional = part.getDate();
            part.confirmDate(date, user, now);
            transactions.flush();
            changes.add(part.getId(), now, "DATE", provisional.toString(), date.toString());
            events.publishEvent(new ActivityPerformed(
                            user,
                            "cash.transaction.date_confirmed",
                            TransactionService.TYPE,
                            part.getId().toString(),
                            "Date confirmée : " + part.getNumber() + ", " + ActivityChange.day(date),
                            now)
                    .withDetail(TransactionService.detail(part))
                    .withChanges(ActivityChange.collect()
                            .value("date", ActivityChange.day(provisional), ActivityChange.day(date))
                            .list()));
        }
        events.publishEvent(new DueDateConfirmed(
                pending.stream().map(CashTransaction::getId).toList(), date));
        return transaction;
    }

    /** Joint un fichier déjà envoyé à une opération reprise qui n'en a pas ; il ne se retire plus (FR-024). */
    @Transactional
    public CashTransaction attachReceipt(UUID id, UUID receiptId, UUID user) {
        transactions.lockWithParts(id);
        var transaction = find(id);
        if (!transaction.isImported()) {
            throw CashErrors.conflict("Un justificatif ne s'ajoute après coup qu'à une opération reprise.")
                    .with("code", "NOT_IMPORTED");
        }
        if (transaction.getStatus() == TransactionStatus.CANCELLED) {
            throw CashErrors.conflict("Cette opération est annulée : aucun justificatif ne peut y être joint.");
        }
        if (receiptOfParts(transaction) != null) {
            throw CashErrors.conflict("Cette opération a déjà son justificatif.")
                    .with("code", "RECEIPT_PRESENT");
        }
        if (receiptId == null) {
            throw CashErrors.field("receiptId", "Joignez une photo ou un PDF du justificatif");
        }
        // Seule la personne qui a envoyé le fichier peut le joindre (revue de sécurité, SPEC 013).
        var receipt = receipts.findById(receiptId)
                .filter(r -> r.isUploadedBy(user))
                .orElseThrow(() -> CashErrors.field("receiptId", "Justificatif introuvable : renvoyez le fichier"));
        receipt.attachTo(id);
        receipts.flush();
        var now = clock.instant().truncatedTo(ChronoUnit.MICROS);
        changes.add(id, now, "RECEIPT", null, null);
        events.publishEvent(new ActivityPerformed(
                        user,
                        "cash.transaction.receipt_added",
                        TransactionService.TYPE,
                        id.toString(),
                        "Justificatif joint : " + transaction.getNumber(),
                        now)
                .withDetail(TransactionService.detail(transaction)));
        return transaction;
    }

    /** Justificatif du versement, porté par l'une de ses parts ; nul s'il manque. */
    @Transactional(readOnly = true)
    public CashReceipt receiptOfParts(CashTransaction transaction) {
        return parts(transaction).stream()
                .map(part -> receipts.findByTransactionId(part.getId()).orElse(null))
                .filter(java.util.Objects::nonNull)
                .findFirst()
                .orElse(null);
    }

    private CashTransaction find(UUID id) {
        return transactions.findById(id).orElseThrow(() -> CashErrors.notFound("Opération"));
    }
}
