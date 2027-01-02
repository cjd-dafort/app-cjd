package mr.cjd.site.clubimport;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.text.Normalizer;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import org.dhatim.fastexcel.reader.Cell;
import org.dhatim.fastexcel.reader.CellType;
import org.dhatim.fastexcel.reader.ReadableWorkbook;
import org.dhatim.fastexcel.reader.Row;

/**
 * Lit la première feuille d'un classeur : en-têtes en ligne 1, une ligne « Total » à part. Les colonnes se reconnaissent au
 * début de leur titre, sans accents ni ponctuation. Aucune erreur ne cite une valeur lue (FR-013).
 */
final class WorkbookReader {

    /** Jour zéro des dates d'un classeur (calendrier 1900). */
    private static final LocalDate EPOCH = LocalDate.of(1899, 12, 30);

    /** Bien au-delà des classeurs du club : un fichier ou un montant aberrant est refusé avant de remplir la mémoire. */
    private static final long MAX_FILE_BYTES = 5L * 1024 * 1024;

    private static final BigDecimal MAX_AMOUNT = BigDecimal.valueOf(10_000_000);

    private WorkbookReader() {}

    /** Une ligne, avec son numéro dans le classeur. */
    record Line(int number, Map<Integer, Cell> cells) {

        /** Texte sans espaces superflus ; nul si la cellule est vide. */
        String text(int column) {
            var cell = cells.get(column);
            if (cell == null || cell.getType() == CellType.EMPTY || cell.getType() == CellType.ERROR) {
                return null;
            }
            String raw;
            if (cell.getType() == CellType.NUMBER) {
                var number = cell.asNumber();
                raw = Math.abs((long) number.scale()) > 30 ? number.toString() : number.toPlainString();
            } else {
                raw = cell.getType() == CellType.STRING ? cell.asString() : cell.getRawValue();
            }
            var clean = raw == null ? "" : raw.replaceAll("[\\s\\u00A0]+", " ").strip();
            return clean.isEmpty() ? null : clean;
        }

        boolean blank(int column) {
            return text(column) == null;
        }

        /** Nombre saisi ou résultat d'une formule ; nul si illisible. */
        BigDecimal number(int column) {
            var cell = cells.get(column);
            if (cell == null || (cell.getType() != CellType.NUMBER && cell.getType() != CellType.FORMULA)) {
                return null;
            }
            try {
                return new BigDecimal(cell.getRawValue().strip());
            } catch (RuntimeException e) {
                return null;
            }
        }

        /** Montant entier positif ou nul ; nul si illisible, négatif ou décimal. */
        Long amount(int column) {
            var number = number(column);
            try {
                return number == null || number.signum() < 0 || number.compareTo(MAX_AMOUNT) > 0
                        ? null
                        : number.longValueExact();
            } catch (ArithmeticException e) {
                return null;
            }
        }

        /** Date du classeur ; nulle si ce n'est pas une date plausible. */
        LocalDate date(int column) {
            var number = number(column);
            if (number == null || number.signum() <= 0 || number.compareTo(BigDecimal.valueOf(100_000)) > 0) {
                return null;
            }
            return EPOCH.plusDays(number.longValue());
        }
    }

    /** Feuille lue ; {@code total} est nul si la ligne « Total » manque. */
    record Table(Workbook workbook, List<String> headers, List<Line> lines, Line total) {

        int column(String title) {
            int found = find(title);
            if (found < 0) {
                throw new ImportUsageException(
                        "Colonne absente dans " + workbook.fileName + ".xlsx : « " + title + " »");
            }
            return found;
        }

        private int find(String title) {
            var key = key(title);
            for (int i = 0; i < headers.size(); i++) {
                if (headers.get(i).startsWith(key)) {
                    return i;
                }
            }
            return -1;
        }

        /** Colonnes « Versé (suivi AAAA) », par année croissante. */
        Map<Integer, Integer> yearColumns() {
            var years = new TreeMap<Integer, Integer>();
            for (int i = 0; i < headers.size(); i++) {
                if (headers.get(i).matches("versesuivi\\d{4}")) {
                    years.put(Integer.valueOf(headers.get(i).substring(10)), i);
                }
            }
            if (years.isEmpty()) {
                throw new ImportUsageException(
                        "Colonne absente dans " + workbook.fileName + ".xlsx : « Versé (suivi AAAA) »");
            }
            return years;
        }
    }

    static Table read(Path folder, Workbook workbook) {
        var file = folder.resolve(workbook.fileName + ".xlsx");
        if (!Files.isRegularFile(file)) {
            throw new ImportUsageException("Fichier absent : " + workbook.fileName + ".xlsx");
        }
        List<Row> rows;
        try {
            if (Files.size(file) > MAX_FILE_BYTES) {
                throw new ImportUsageException("Fichier trop lourd (5 Mo au plus) : " + workbook.fileName + ".xlsx");
            }
        } catch (IOException e) {
            throw new ImportUsageException("Fichier illisible : " + workbook.fileName + ".xlsx");
        }
        try (var content = new ReadableWorkbook(file.toFile())) {
            if (content.isDate1904()) {
                throw new ImportUsageException("Calendrier 1904 non pris en charge : " + workbook.fileName + ".xlsx");
            }
            rows = content.getFirstSheet().read();
        } catch (ImportUsageException e) {
            throw e;
        } catch (IOException | RuntimeException e) {
            // La cause peut citer le contenu d'une cellule : elle n'est pas reprise.
            throw new ImportUsageException("Fichier illisible : " + workbook.fileName + ".xlsx");
        }
        List<String> headers = null;
        var lines = new ArrayList<Line>();
        Line total = null;
        for (var row : rows) {
            var cells = new TreeMap<Integer, Cell>();
            for (var cell : row) {
                if (cell != null) {
                    cells.put(cell.getColumnIndex(), cell);
                }
            }
            var line = new Line(row.getRowNum(), cells);
            if (headers == null) {
                headers = headers(line);
                continue;
            }
            if (cells.keySet().stream().allMatch(line::blank)) {
                continue;
            }
            var first = line.text(0);
            if (first != null && key(first).equals("total")) {
                total = line;
            } else {
                lines.add(line);
            }
        }
        if (headers == null) {
            throw new ImportUsageException("Fichier vide : " + workbook.fileName + ".xlsx");
        }
        return new Table(workbook, headers, lines, total);
    }

    private static List<String> headers(Line line) {
        var headers = new ArrayList<String>();
        int last =
                line.cells().keySet().stream().mapToInt(Integer::intValue).max().orElse(-1);
        for (int i = 0; i <= last; i++) {
            var text = line.text(i);
            headers.add(text == null ? "" : key(text));
        }
        return headers;
    }

    /** « Date d’adhésion » devient « datedadhesion ». */
    static String key(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD)
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]", "");
    }
}
