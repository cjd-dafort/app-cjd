package mr.cjd.site.cashbook.infra;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Trace des modifications d'une opération, ancienne et nouvelle valeur (SPEC 013.1, FR-004) ; ajout seulement. */
@Repository
public class TransactionChanges {

    private final JdbcClient jdbc;

    TransactionChanges(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public record Change(String field, String from, String to) {}

    public void add(UUID transactionId, Instant at, String field, String from, String to) {
        jdbc.sql("INSERT INTO cash_transaction_change (transaction_id, changed_at, field, old_value, new_value)"
                        + " VALUES (:id, :at, :field, :from, :to)")
                .param("id", transactionId)
                .param("at", Timestamp.from(at))
                .param("field", field)
                .param("from", from)
                .param("to", to)
                .update();
    }

    /** Changements regroupés par date de modification, dans l'ordre d'écriture. */
    public Map<Instant, List<Change>> of(UUID transactionId) {
        record Row(Instant at, Change change) {}
        return jdbc
                .sql("SELECT changed_at, field, old_value, new_value FROM cash_transaction_change"
                        + " WHERE transaction_id = :id ORDER BY changed_at, id")
                .param("id", transactionId)
                .query((rs, n) -> new Row(
                        rs.getTimestamp("changed_at").toInstant(),
                        new Change(rs.getString("field"), rs.getString("old_value"), rs.getString("new_value"))))
                .list()
                .stream()
                .collect(Collectors.groupingBy(
                        Row::at, LinkedHashMap::new, Collectors.mapping(Row::change, Collectors.toList())));
    }
}
