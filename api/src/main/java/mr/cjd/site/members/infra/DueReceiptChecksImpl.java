package mr.cjd.site.members.infra;

import java.util.Collection;
import java.util.UUID;
import mr.cjd.site.cashbook.api.DueReceiptChecks;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Paiements de cotisation sans reçu (enregistrés avant la SPEC 022), vus de la caisse (SPEC 013.3). */
@Component
class DueReceiptChecksImpl implements DueReceiptChecks {

    private final JdbcClient jdbc;

    DueReceiptChecksImpl(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public int withoutReceipt(Collection<UUID> transactionIds) {
        if (transactionIds.isEmpty()) {
            return 0;
        }
        return jdbc.sql("SELECT count(*) FROM due_payment p WHERE p.cash_transaction_id IN (:ids)"
                        + " AND NOT EXISTS (SELECT 1 FROM due_receipt r WHERE r.payment_id = p.id)")
                .param("ids", transactionIds)
                .query(Integer.class)
                .single();
    }
}
