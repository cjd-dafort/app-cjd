package mr.cjd.site.reports.domain;

import java.util.List;
import mr.cjd.site.cashbook.api.CashFigures;

/**
 * Chiffres d'une subvention (FR-004), calculés à partir des opérations rattachées qui comptent (validées, hors
 * contre-passation, research R-03) : reçu, dépensé, part du reçu dépensée, reste = reçu − dépensé (peut être négatif),
 * à recevoir = max(accordé − reçu, 0), dépassement de l'accordé = max(dépensé − accordé, 0), dépassement du reçu =
 * max(dépensé − reçu, 0), avancé par le club (SPEC 015.1, FR-001).
 */
public record GrantFigures(
        long received,
        long spent,
        int spentShare,
        long remaining,
        long toReceive,
        long overrun,
        long receivedOverrun,
        int allocationCount) {

    public static GrantFigures of(long granted, List<CashFigures.TransactionLine> allocated) {
        long received = 0;
        long spent = 0;
        for (var line : allocated) {
            if (!line.counted()) {
                continue;
            }
            if ("INCOME".equals(line.type())) {
                received += line.amount();
            } else if ("EXPENSE".equals(line.type())) {
                spent += line.amount();
            }
        }
        return new GrantFigures(
                received,
                spent,
                Shares.percent(spent, received),
                received - spent,
                Math.max(granted - received, 0),
                Math.max(spent - granted, 0),
                Math.max(spent - received, 0),
                allocated.size());
    }
}
