package mr.cjd.site.reports.web.dto;

import java.util.List;
import mr.cjd.site.reports.domain.AnnualReport;
import mr.cjd.site.reports.domain.GrantReport;

/** Rapport d'une subvention (contrat : schéma {@code GrantReport}). */
public record GrantReportDto(
        GrantDto grant, List<GrantReport.Line> transactions, List<AnnualReport.AmountLine> byCategory) {

    public static GrantReportDto of(GrantReport report) {
        return new GrantReportDto(GrantDto.of(report.grant()), report.transactions(), report.byCategory());
    }
}
