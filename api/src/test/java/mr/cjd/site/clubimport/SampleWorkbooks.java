package mr.cjd.site.clubimport;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.dhatim.fastexcel.Workbook;

/**
 * Classeurs fictifs de la SPEC 038, de même forme que ceux du club. Aucun nom, téléphone ni montant réel : trois membres
 * inventés, et une cellule à changer par anomalie. Totaux d'origine : adhésions 150, versements 800, entrées 1 500,
 * sorties 700, soit un solde de 1 750 MRU, au montant mensuel de 20 MRU.
 */
final class SampleWorkbooks {

    static final String MEMBERS = "Adhesions";
    static final String DUES = "Versements";
    static final String INCOMES = "Entrees";
    static final String EXPENSES = "Sorties";

    static final String FIRST_NAME = "Fictif Premier";
    static final String FIRST_PHONE = "22000001";
    static final String DONOR = "Donateur Imaginaire";
    static final long BALANCE = 1750;

    private final Map<String, List<Object[]>> sheets = new HashMap<>();
    private final List<String> decisions = new ArrayList<>();

    SampleWorkbooks() {
        sheet(
                MEMBERS,
                row("ID Membre", "Nom & Prénom", "Téléphone", "Date d’adhésion", "Montant d’adhésion(MRU)"),
                row("M001", FIRST_NAME, "22 00 00 01", day(2025, 7, 10), 50),
                row("M002", "Fictif Deuxième", "(+222) 3 30 00 00 2", day(2026, 1, 15), 50),
                row("M007", "Fictif Septième", null, day(2026, 3, 1), 50),
                row("Total", null, null, null, 150));
        sheet(
                DUES,
                row(
                        "ID Adhésion",
                        "Nom & Prénom",
                        "Date d'adhésion",
                        "Versé (suivi 2025)",
                        "Versé (suivi 2026)",
                        "Versé (suivi 2027)",
                        "Nouveaux versements",
                        "Total versé",
                        "Mois payés",
                        "Payé jusqu'à"),
                // Juillet à décembre 2025, puis toute l'année 2026 : trois exercices.
                row("M001", FIRST_NAME, day(2025, 7, 10), 120, 240, 0, null, 360, 18, null),
                // Un an d'avance, puis un versement de plus.
                row("M002", "Fictif Deuxième", day(2026, 1, 15), 0, 240, 180, 20, 440, 22, null),
                row("M007", "Fictif Septième", day(2026, 3, 1), 0, 0, 0, null, 0, 0, null),
                row("Total", null, null, 120, 480, 180, 20, 800, null, null));
        sheet(
                INCOMES,
                row("Date", "Source", "Type", "Montant (MRU)", "Mode de paiement", "Observation"),
                row(day(2025, 9, 20), DONOR, "Don", 1000, "Masrvi", "Don pour les cours"),
                row(day(2025, 10, 5), null, "Don", 400, "Masrvi", "Don Anonyme"),
                row(day(2025, 11, 5), null, "Vente", 100, "Masrvi", null),
                row("Total", null, null, 1500, null, null));
        sheet(
                EXPENSES,
                row("Date", "Motif", "Catégorie", "Montant (MRU)", "Payé à", "Observation"),
                row(day(2025, 10, 1), "Cahiers fictifs", "Paiement", 600, "Librairie Imaginaire", null),
                row(day(2025, 10, 2), "Frais de retrait", "Frais", 100, "Masrvi", null),
                row("Total", null, null, 700, null, null));
        decisions.addAll(List.of(
                "Versements;;MENSUALITE;20",
                "Sorties;2;CATEGORIE;Cours et fournitures",
                "Sorties;3;CATEGORIE;Frais financiers"));
    }

    static LocalDate day(int year, int month, int day) {
        return LocalDate.of(year, month, day);
    }

    private static Object[] row(Object... values) {
        return values;
    }

    private void sheet(String name, Object[]... rows) {
        sheets.put(name, new ArrayList<>(Arrays.asList(rows)));
    }

    /** Change une cellule ; {@code line} est le numéro affiché par le tableur, {@code column} part de 0. */
    SampleWorkbooks set(String sheet, int line, int column, Object value) {
        sheets.get(sheet).get(line - 1)[column] = value;
        return this;
    }

    SampleWorkbooks removeLine(String sheet, int line) {
        sheets.get(sheet).remove(line - 1);
        return this;
    }

    SampleWorkbooks decide(String line) {
        decisions.add(line);
        return this;
    }

    SampleWorkbooks withoutDecision(String start) {
        decisions.removeIf(d -> d.startsWith(start));
        return this;
    }

    Path write(Path folder) {
        try {
            Files.createDirectories(folder);
            for (var sheet : sheets.entrySet()) {
                write(folder.resolve(sheet.getKey() + ".xlsx"), sheet.getKey(), sheet.getValue());
            }
            var lines = new ArrayList<>(List.of("fichier;ligne;decision;valeur"));
            lines.addAll(decisions);
            Files.write(folder.resolve("decisions.csv"), lines);
            return folder;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static void write(Path file, String name, List<Object[]> rows) throws IOException {
        try (var out = Files.newOutputStream(file);
                var workbook = new Workbook(out, "test", "1.0")) {
            var sheet = workbook.newWorksheet(name);
            for (int r = 0; r < rows.size(); r++) {
                for (int c = 0; c < rows.get(r).length; c++) {
                    switch (rows.get(r)[c]) {
                        case null -> {}
                        case LocalDate date -> {
                            sheet.value(r, c, date);
                            sheet.style(r, c).format("dd/mm/yyyy").set();
                        }
                        case Number number -> sheet.value(r, c, number);
                        case Object text -> sheet.value(r, c, text.toString());
                    }
                }
            }
        }
    }
}
