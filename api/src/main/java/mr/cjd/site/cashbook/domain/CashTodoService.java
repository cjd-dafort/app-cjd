package mr.cjd.site.cashbook.domain;

import mr.cjd.site.cashbook.api.CashTodoApi;
import mr.cjd.site.cashbook.infra.TransactionQueries;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Éléments « À faire » de la caisse : seules les dépenses passent par la validation (FR-003 de la SPEC 013). */
@Service
class CashTodoService implements CashTodoApi {

    private final TransactionQueries queries;

    CashTodoService(TransactionQueries queries) {
        this.queries = queries;
    }

    @Override
    @Transactional(readOnly = true)
    public PendingExpenses pendingExpenses() {
        var pending = queries.pending();
        return new PendingExpenses(pending.count(), pending.amount());
    }

    @Override
    @Transactional(readOnly = true)
    public int rejectedCount() {
        return queries.rejectedCount();
    }
}
