package mr.cjd.site.reports.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.common.listing.ListExport;
import mr.cjd.site.common.listing.ListPdf;
import mr.cjd.site.common.listing.ListWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Exports Excel et PDF des listes des rapports (SPEC 015.3) : catégories, subventions et soldes par compte. L'écran
 * n'envoie que les clés des lignes à écrire, dans son ordre ; les chiffres sont recalculés ici. Chaque export est inscrit
 * au journal d'activité.
 */
@Service
public class ReportListExportService {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.FRANCE);

    public enum ReportList {
        CATEGORIES("categories", "Catégories", "categories"),
        GRANTS("grants", "Subventions", "subventions"),
        ACCOUNTS("accounts", "Soldes par compte", "soldes");

        private final String path;
        private final String title;
        private final String fileName;

        ReportList(String path, String title, String fileName) {
            this.path = path;
            this.title = title;
            this.fileName = fileName;
        }
    }

    public enum Format {
        EXCEL("Excel", "xlsx"),
        PDF("PDF", "pdf");

        private final String label;
        private final String extension;

        Format(String label, String extension) {
            this.label = label;
            this.extension = extension;
        }
    }

    public record Export(String fileName, Format format, byte[] content) {}

    private record Table(List<ListExport.Column> columns, Map<String, List<Object>> rows) {}

    private final AnnualReportService annual;
    private final GrantService grants;
    private final ListPdf pdf;
    private final ExportLog exports;
    private final Clock clock;

    ReportListExportService(
            AnnualReportService annual, GrantService grants, ListPdf pdf, ExportLog exports, Clock clock) {
        this.annual = annual;
        this.grants = grants;
        this.pdf = pdf;
        this.exports = exports;
        this.clock = clock;
    }

    /**
     * @param year année de début de l'exercice, sans objet pour les subventions (elles ne dépendent pas de l'exercice)
     * @param ids clés des lignes à écrire, dans l'ordre : {@code INCOME:Don}, identifiant de subvention ou nom de compte
     */
    @Transactional
    public Export export(String list, String extension, Integer year, List<String> ids, UUID actor) {
        var which = java.util.Arrays.stream(ReportList.values())
                .filter(l -> l.path.equals(list))
                .findFirst()
                .orElseThrow(() -> ReportErrors.notFound("Liste"));
        var format = java.util.Arrays.stream(Format.values())
                .filter(f -> f.extension.equals(extension))
                .findFirst()
                .orElseThrow(() -> ReportErrors.notFound("Format"));
        if (ids == null || ids.size() > ListExport.MAX_ROWS || ids.stream().anyMatch(Objects::isNull)) {
            throw ReportErrors.field("ids", "Sélection invalide : 10 000 lignes au plus");
        }
        FiscalYear fiscalYear = which == ReportList.GRANTS ? null : annual.year(year);
        var report = fiscalYear == null ? null : annual.annual(fiscalYear);
        var table = switch (which) {
            case CATEGORIES -> categories(report);
            case GRANTS -> grantRows();
            case ACCOUNTS -> accounts(report);
        };
        var rows = ids.stream()
                .distinct()
                .map(table.rows()::get)
                .filter(Objects::nonNull)
                .toList();
        var count = rows.size() + (rows.size() > 1 ? " lignes" : " ligne");
        var scope =
                fiscalYear == null ? count : "Exercice " + fiscalYear.label() + " · " + count + pendingDates(report);
        var export = new ListExport(which.title, scope, table.columns(), rows);
        byte[] content;
        if (format == Format.EXCEL) {
            content = ListWorkbook.write(export);
        } else {
            content = pdf.write(export);
        }
        exports.exported(
                actor,
                "REPORT_LIST",
                which.path,
                "Liste « " + which.title + " » des rapports exportée (" + format.label + ")",
                which.title + " · " + scope + " · " + format.label);
        var suffix = fiscalYear == null ? LocalDate.now(clock).toString() : fiscalYear.label();
        return new Export(which.fileName + "-" + suffix + "." + format.extension, format, content);
    }

    /** SPEC 038, FR-022 : versements repris comptés à une date provisoire. */
    private static String pendingDates(AnnualReport report) {
        var pending = report.pendingDates();
        return pending.count() == 0
                ? ""
                : " · Dates à confirmer : " + pending.count() + (pending.count() > 1 ? " versements" : " versement")
                        + ", " + pending.amount() + " MRU";
    }

    private static Table categories(AnnualReport report) {
        var rows = new LinkedHashMap<String, List<Object>>();
        for (var line : report.incomeByCategory()) {
            rows.put("INCOME:" + line.label(), category(line, "Recette"));
        }
        for (var line : report.expenseByCategory()) {
            rows.put("EXPENSE:" + line.label(), category(line, "Dépense"));
        }
        return new Table(
                List.of(text("Catégorie", 32), text("Type", 14), number("Montant (MRU)", 18), number("Part (%)", 10)),
                rows);
    }

    private static List<Object> category(AnnualReport.AmountLine line, String type) {
        // Comme à l'écran : une part non nulle arrondie à 0 n'est pas écrite 0.
        Object share = line.percent() == 0 && line.amount() > 0 ? "< 1 %" : line.percent();
        return List.of(line.label(), type, line.amount(), share);
    }

    private Table grantRows() {
        var rows = new LinkedHashMap<String, List<Object>>();
        for (var view : grants.list("ALL")) {
            var figures = view.figures();
            rows.put(
                    view.grant().getId().toString(),
                    List.of(
                            view.funderName(),
                            view.grant().getTitle(),
                            figures.received(),
                            figures.spent(),
                            figures.remaining(),
                            status(view)));
        }
        return new Table(
                List.of(
                        text("Financeur", 18),
                        text("Projet", 32),
                        number("Reçu (MRU)", 15),
                        number("Dépensé (MRU)", 15),
                        number("Reste (MRU)", 15),
                        text("Statut", 12)),
                rows);
    }

    /** Statut affiché (research R-04) : « Soldée » quand une subvention en cours a tout dépensé de ce qu'elle a reçu. */
    private static String status(GrantService.View view) {
        var status = view.grant().getStatus();
        var figures = view.figures();
        return status == GrantStatus.ONGOING && figures.received() > 0 && figures.remaining() == 0
                ? "Soldée"
                : status.label();
    }

    private static Table accounts(AnnualReport report) {
        var rows = new LinkedHashMap<String, List<Object>>();
        for (var account : report.accounts()) {
            rows.put(
                    account.name(),
                    List.of(
                            account.name() + (account.active() ? "" : " (désactivé)"),
                            account.opening(),
                            account.inflow(),
                            account.outflow(),
                            account.closing()));
        }
        var opening = LocalDate.of(report.year(), 9, 1);
        return new Table(
                List.of(
                        text("Compte", 28),
                        number("Au " + day(opening), 18),
                        number("Entrées", 16),
                        number("Sorties", 16),
                        number("Au " + day(report.availableOn()), 18)),
                rows);
    }

    private static String day(LocalDate date) {
        return date.format(DAY).replaceFirst("^1 ", "1er ");
    }

    private static ListExport.Column text(String label, double width) {
        return new ListExport.Column(label, width, ListExport.Type.TEXT);
    }

    private static ListExport.Column number(String label, double width) {
        return new ListExport.Column(label, width, ListExport.Type.NUMBER);
    }
}
