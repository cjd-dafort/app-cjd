package mr.cjd.site.reports.domain;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.common.CsvWriter;
import mr.cjd.site.members.api.DueFigures;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** État des cotisations de l'exercice (US4) : compteurs et totaux, jamais de nom (version publique comprise). */
@Service
public class DuesReportService {

    /** Contrat : schéma {@code DuesSummary} ; {@code counts} indexé par statut, dans l'ordre d'affichage. */
    public record DuesSummary(
            int year,
            String label,
            boolean amountKnown,
            Map<String, Long> counts,
            Map<String, String> labels,
            long collected,
            long expectedToDate,
            long expected,
            int memberCount) {}

    private final DueFigures dues;
    private final ExportLog exports;

    DuesReportService(DueFigures dues, ExportLog exports) {
        this.dues = dues;
        this.exports = exports;
    }

    @Transactional(readOnly = true)
    public DuesSummary summary(FiscalYear year) {
        var s = dues.summary(year.start());
        var counts = new LinkedHashMap<String, Long>();
        var labels = new LinkedHashMap<String, String>();
        for (var c : s.counts()) {
            counts.put(c.status(), c.count());
            labels.put(c.status(), c.label());
        }
        return new DuesSummary(
                s.fiscalYear(),
                year.label(),
                s.amountKnown(),
                counts,
                labels,
                s.collected(),
                s.expectedToDate(),
                s.expected(),
                s.memberCount());
    }

    /** Version publique en CSV (US4.2) : compteurs et totaux, inscrite au journal d'activité. */
    @Transactional
    public byte[] exportCsv(FiscalYear year, UUID actor) {
        var s = summary(year);
        var csv = new CsvWriter()
                .line(List.of("État des cotisations", "Exercice " + s.label()))
                .line(List.of("Statut", "Membres"));
        s.counts().forEach((status, count) -> csv.line(List.of(s.labels().get(status), Long.toString(count))));
        csv.line(List.of("Membres actifs", Integer.toString(s.memberCount())))
                .line(List.of("Total encaissé (MRU)", Long.toString(s.collected())))
                .line(List.of(
                        "Total dû à ce jour (MRU)",
                        s.amountKnown() ? Long.toString(s.expectedToDate()) : "[À CONFIRMER]"))
                .line(List.of(
                        "Total attendu sur l'exercice (MRU)",
                        s.amountKnown() ? Long.toString(s.expected()) : "[À CONFIRMER]"));
        exports.exported(
                actor,
                "DUES",
                String.valueOf(year.start()),
                "État des cotisations exporté (CSV, version publique) : exercice " + s.label(),
                "État des cotisations · exercice " + s.label() + " · CSV");
        return csv.bytes();
    }
}
