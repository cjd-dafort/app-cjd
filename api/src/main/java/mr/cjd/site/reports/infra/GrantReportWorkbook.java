package mr.cjd.site.reports.infra;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import mr.cjd.site.reports.domain.GrantReport;
import org.dhatim.fastexcel.Workbook;
import org.dhatim.fastexcel.Worksheet;

/**
 * Rapport d'une subvention en classeur (SPEC 015.1, US4-2) : montants en nombres, dates en dates, textes jamais écrits
 * comme formule. Ni bénéficiaire, ni auteur de saisie, ni fichier de justificatif (FR-010).
 */
public final class GrantReportWorkbook {

    private static final String DATE = "dd/mm/yyyy";
    private static final String AMOUNT = "#,##0";

    private GrantReportWorkbook() {}

    public static byte[] render(GrantReport report, LocalDate printedOn) {
        var out = new ByteArrayOutputStream();
        try (var workbook = new Workbook(out, "CJD", "1.0")) {
            summary(workbook.newWorksheet("Synthèse"), report, printedOn);
            transactions(workbook.newWorksheet("Opérations"), report);
            categories(workbook.newWorksheet("Catégories"), report);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return out.toByteArray();
    }

    private static void summary(Worksheet sheet, GrantReport report, LocalDate printedOn) {
        var grant = report.grant().grant();
        var figures = report.grant().figures();
        sheet.width(0, 34);
        sheet.width(1, 60);
        int row = 0;
        text(sheet, row++, "Bailleur", report.grant().funderName());
        text(sheet, row++, "Objet", grant.getTitle());
        if (grant.getTitleAr() != null) {
            text(sheet, row++, "Objet (arabe)", grant.getTitleAr());
        }
        date(sheet, row++, "Début", grant.getStartDate());
        date(sheet, row++, "Fin", grant.getEndDate());
        text(sheet, row++, "Statut", grant.getStatus().label());
        if (grant.getAgreementReference() != null) {
            text(sheet, row++, "Référence de la convention", grant.getAgreementReference());
        }
        date(sheet, row++, "Rapport établi le", printedOn);
        row++;
        amount(sheet, row++, "Accordé (MRU)", grant.getGrantedAmount());
        amount(sheet, row++, "Reçu (MRU)", figures.received());
        amount(sheet, row++, "Dépensé (MRU)", figures.spent());
        amount(sheet, row++, "Reste (MRU)", figures.remaining());
        amount(sheet, row++, "Part du reçu dépensée (%)", figures.spentShare());
        amount(sheet, row++, "À recevoir (MRU)", figures.toReceive());
        amount(sheet, row++, "Dépassement du reçu (MRU)", figures.receivedOverrun());
        amount(sheet, row, "Dépassement de l'accordé (MRU)", figures.overrun());
    }

    private static void transactions(Worksheet sheet, GrantReport report) {
        header(
                sheet,
                "Date",
                "Type",
                "Libellé",
                "Catégorie",
                "Montant (MRU)",
                "Statut",
                "Compté",
                "Justificatif",
                "Référence du justificatif");
        sheet.width(2, 50);
        int row = 1;
        for (var t : report.transactions()) {
            dateCell(sheet, row, 0, t.date());
            sheet.value(row, 1, GrantReportLabels.type(t.type()));
            sheet.value(row, 2, t.label());
            sheet.value(row, 3, t.category());
            amountCell(sheet, row, 4, t.amount());
            sheet.value(row, 5, GrantReportLabels.status(t.status()));
            sheet.value(row, 6, t.counted() ? "Oui" : "Non");
            if ("EXPENSE".equals(t.type())) {
                sheet.value(row, 7, t.receiptNumber() == null ? GrantReportLabels.NO_RECEIPT : t.receiptNumber());
            }
            sheet.value(row, 8, t.receiptReference());
            row++;
        }
    }

    private static void categories(Worksheet sheet, GrantReport report) {
        header(sheet, "Dépenses par catégorie", "Montant (MRU)", "Part (%)");
        sheet.width(0, 40);
        int row = 1;
        for (var line : report.byCategory()) {
            sheet.value(row, 0, line.label());
            amountCell(sheet, row, 1, line.amount());
            sheet.value(row, 2, line.percent());
            row++;
        }
        sheet.value(row, 0, "Total");
        sheet.style(row, 0).bold().set();
        amountCell(sheet, row, 1, report.grant().figures().spent());
    }

    private static void header(Worksheet sheet, String... titles) {
        for (int column = 0; column < titles.length; column++) {
            sheet.value(0, column, titles[column]);
            sheet.style(0, column).bold().set();
            sheet.width(column, 20);
        }
        sheet.freezePane(0, 1);
    }

    private static void label(Worksheet sheet, int row, String label) {
        sheet.value(row, 0, label);
        sheet.style(row, 0).bold().set();
    }

    private static void text(Worksheet sheet, int row, String label, String value) {
        label(sheet, row, label);
        sheet.value(row, 1, value);
    }

    private static void date(Worksheet sheet, int row, String label, LocalDate value) {
        label(sheet, row, label);
        dateCell(sheet, row, 1, value);
        sheet.style(row, 1).format(DATE).horizontalAlignment("left").set();
    }

    private static void amount(Worksheet sheet, int row, String label, long value) {
        label(sheet, row, label);
        amountCell(sheet, row, 1, value);
        sheet.style(row, 1).format(AMOUNT).horizontalAlignment("left").set();
    }

    private static void dateCell(Worksheet sheet, int row, int column, LocalDate value) {
        sheet.value(row, column, value);
        sheet.style(row, column).format(DATE).set();
    }

    private static void amountCell(Worksheet sheet, int row, int column, long value) {
        sheet.value(row, column, value);
        sheet.style(row, column).format(AMOUNT).set();
    }
}
