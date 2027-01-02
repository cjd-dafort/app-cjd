package mr.cjd.site.members.domain;

import java.time.Clock;
import mr.cjd.site.cashbook.api.DueDateConfirmed;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.cashbook.api.IncomeReceiptNumbers;
import mr.cjd.site.members.infra.DuePaymentRepository;
import mr.cjd.site.members.infra.DueReceiptRepository;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Date les paiements d'un versement repris et numérote leurs reçus, dans la transaction de la caisse (SPEC 038). */
@Component
class DueDateListener {

    private final DuePaymentRepository payments;
    private final DueReceiptRepository receipts;
    private final IncomeReceiptNumbers numbers;
    private final Clock clock;

    DueDateListener(
            DuePaymentRepository payments, DueReceiptRepository receipts, IncomeReceiptNumbers numbers, Clock clock) {
        this.payments = payments;
        this.receipts = receipts;
        this.numbers = numbers;
        this.clock = clock;
    }

    @EventListener
    @Transactional(propagation = Propagation.MANDATORY)
    public void dateConfirmed(DueDateConfirmed event) {
        // Exercice de la date du paiement, comme pour un encaissement ordinaire (SPEC 022, R-07).
        int receiptYear = FiscalYear.of(event.date()).start();
        for (var transactionId : event.transactionIds()) {
            var payment = payments.findByCashTransactionId(transactionId).orElseThrow();
            payment.confirmPaidOn(event.date());
            payments.flush();
            receipts.saveAndFlush(
                    new DueReceipt(payment.getId(), receiptYear, numbers.next(receiptYear), clock.instant()));
        }
    }
}
