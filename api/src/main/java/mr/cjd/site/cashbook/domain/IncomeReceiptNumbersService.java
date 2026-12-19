package mr.cjd.site.cashbook.domain;

import mr.cjd.site.cashbook.api.IncomeReceiptNumbers;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Incrément atomique : la ligne de l'exercice reste verrouillée jusqu'à la fin de la transaction de l'appelant. */
@Service
class IncomeReceiptNumbersService implements IncomeReceiptNumbers {

    private final JdbcClient jdbc;

    IncomeReceiptNumbersService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public int next(int fiscalYear) {
        return jdbc.sql("""
                        insert into income_receipt_counter (fiscal_year, last_number) values (:year, 1)
                        on conflict (fiscal_year)
                        do update set last_number = income_receipt_counter.last_number + 1
                        returning last_number""").param("year", fiscalYear).query(Integer.class).single();
    }
}
