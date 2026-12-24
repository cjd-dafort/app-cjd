package mr.cjd.site.cashbook.domain;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import mr.cjd.site.cashbook.infra.ClosingQueries;
import org.springframework.stereotype.Component;

/** Dates fermées par la dernière clôture (SPEC 013.3, FR-004) ; la base applique la même règle par déclencheur. */
@Component
class ClosedMonths {

    private static final DateTimeFormatter MONTH = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.FRENCH);

    private final ClosingQueries queries;

    ClosedMonths(ClosingQueries queries) {
        this.queries = queries;
    }

    boolean contains(LocalDate date) {
        return queries.last()
                .filter(c -> !date.isAfter(c.month().atEndOfMonth()))
                .isPresent();
    }

    /** Décision ou annulation : attend une clôture en cours, dont les totaux doivent rester cohérents entre eux. */
    void awaitClosing() {
        queries.lockForEntry();
    }

    /** Refuse une date fermée, après avoir attendu une clôture en cours. */
    void requireOpen(LocalDate date) {
        queries.lockForEntry();
        queries.last().filter(c -> !date.isAfter(c.month().atEndOfMonth())).ifPresent(c -> {
            throw CashErrors.field(
                    "date",
                    "La caisse est clôturée jusqu'à " + MONTH.format(c.month())
                            + " : choisissez une date plus récente");
        });
    }

    /** Refuse de modifier une opération d'un mois clôturé. */
    void requireEditable(LocalDate date) {
        queries.lockForEntry();
        if (contains(date)) {
            throw CashErrors.conflict("Le mois de cette opération est clôturé : elle ne se modifie plus.");
        }
    }
}
