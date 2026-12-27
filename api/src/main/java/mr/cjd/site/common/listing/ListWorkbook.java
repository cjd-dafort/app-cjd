package mr.cjd.site.common.listing;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import org.dhatim.fastexcel.Workbook;

/** Classeur Excel d'une liste (SPEC 011.2) : nombres et dates typés, textes jamais interprétés comme formules. */
public final class ListWorkbook {

    private ListWorkbook() {}

    public static byte[] write(ListExport export) {
        var out = new ByteArrayOutputStream();
        try (var workbook = new Workbook(out, "CJD", "1.0")) {
            var sheet = workbook.newWorksheet(export.title());
            var columns = export.columns();
            for (int column = 0; column < columns.size(); column++) {
                sheet.value(0, column, columns.get(column).label());
                sheet.style(0, column).bold().set();
                sheet.width(column, columns.get(column).width());
            }
            sheet.freezePane(0, 1);
            int row = 1;
            for (var values : export.rows()) {
                for (int column = 0; column < values.size(); column++) {
                    switch (values.get(column)) {
                        case null -> {}
                        case LocalDate date -> {
                            sheet.value(row, column, date);
                            sheet.style(row, column).format("dd/mm/yyyy").set();
                        }
                        case Number number -> sheet.value(row, column, number);
                        case Object text -> sheet.value(row, column, text.toString());
                    }
                }
                row++;
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return out.toByteArray();
    }
}
