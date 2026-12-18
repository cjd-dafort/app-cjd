package mr.cjd.site.cashbook.infra;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.CashReceipt;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CashReceiptRepository extends JpaRepository<CashReceipt, UUID> {

    Optional<CashReceipt> findByTransactionId(UUID transactionId);

    /** Justificatifs retirés (remplacés) d'une opération, conservés et jamais purgés (V013_1). */
    List<CashReceipt> findByReplacedFromOrderByUploadedAtDesc(UUID transactionId);

    List<CashReceipt> findByTransactionIdIsNullAndReplacedFromIsNullAndUploadedAtBefore(Instant limit);
}
