package mr.cjd.site.cashbook.web.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.BulkValidation;
import mr.cjd.site.cashbook.domain.CashErrors;
import mr.cjd.site.cashbook.domain.TransactionStatus;
import mr.cjd.site.cashbook.domain.TransactionTab;
import mr.cjd.site.cashbook.domain.TransactionType;
import mr.cjd.site.cashbook.infra.TransactionQueries;
import mr.cjd.site.common.listing.ListExport;

/** Corps des actions sur la liste (SPEC 011.2) : filtres de l'écran et, s'il y en a une, sélection. */
public final class ListRequests {

    private ListRequests() {}

    public record FilterInput(
            LocalDate from,
            LocalDate to,
            UUID accountId,
            UUID categoryId,
            TransactionType type,
            TransactionStatus status,
            String q,
            TransactionTab tab,
            Boolean decided,
            Boolean datePending) {}

    /** {@code ids} absent : tout le résultat filtré. */
    public record Export(FilterInput filter, String sort, Set<UUID> ids) {}

    public record Selection(FilterInput filter, Set<UUID> ids) {}

    public record Validation(List<BulkValidation.Item> items) {}

    public record Ids(List<UUID> ids) {}

    public static TransactionQueries.Filter filter(FilterInput f, Set<UUID> ids) {
        if (ids != null && (ids.size() > ListExport.MAX_ROWS || ids.stream().anyMatch(Objects::isNull))) {
            throw CashErrors.field("ids", "Sélection invalide : 10 000 lignes au plus");
        }
        return f == null
                ? new TransactionQueries.Filter(null, null, null, null, null, null, null, null, ids, null, null)
                : new TransactionQueries.Filter(
                        f.from(),
                        f.to(),
                        f.accountId(),
                        f.categoryId(),
                        f.type(),
                        f.status(),
                        f.q(),
                        f.tab(),
                        ids,
                        f.decided(),
                        f.datePending());
    }
}
