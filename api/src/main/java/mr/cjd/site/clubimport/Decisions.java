package mr.cjd.site.clubimport;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * Décisions du bureau ({@code decisions.csv}, R-03) : en-tête {@code fichier;ligne;decision;valeur}. Un fichier absent vaut
 * « aucune décision » : le contrôle dit alors ce qu'il faut trancher.
 */
record Decisions(Long monthlyAmount, Map<Integer, String> categories, Set<Key> kept, Set<Key> excluded) {

    record Key(Workbook workbook, int line) {}

    boolean keeps(Workbook workbook, int line) {
        return kept.contains(new Key(workbook, line));
    }

    boolean excludes(Workbook workbook, int line) {
        return excluded.contains(new Key(workbook, line));
    }

    static Decisions read(Path folder) {
        var file = folder.resolve("decisions.csv");
        if (!Files.exists(file)) {
            return new Decisions(null, Map.of(), Set.of(), Set.of());
        }
        java.util.List<String> lines;
        try {
            lines = Files.readString(file, StandardCharsets.UTF_8)
                    .replace("\uFEFF", "")
                    .lines()
                    .toList();
        } catch (IOException e) {
            throw new ImportUsageException("Fichier illisible : decisions.csv");
        }
        if (lines.isEmpty() || !lines.getFirst().strip().equals("fichier;ligne;decision;valeur")) {
            throw new ImportUsageException("decisions.csv : en-tête attendu « fichier;ligne;decision;valeur »");
        }
        Long monthly = null;
        var categories = new HashMap<Integer, String>();
        var kept = new HashSet<Key>();
        var excluded = new HashSet<Key>();
        for (int i = 1; i < lines.size(); i++) {
            if (lines.get(i).isBlank()) {
                continue;
            }
            var parts = lines.get(i).split(";", 4);
            var workbook = parts.length < 3 ? null : Workbook.named(parts[0].strip());
            if (workbook == null) {
                throw invalid(i);
            }
            var value = parts.length < 4 ? "" : parts[3].strip();
            var decision = parts[2].strip();
            boolean fresh = switch (decision) {
                case "MENSUALITE" -> {
                    if (workbook != Workbook.DUES || !parts[1].isBlank() || !value.matches("[1-9][0-9]{0,6}")) {
                        throw invalid(i);
                    }
                    boolean first = monthly == null;
                    monthly = Long.valueOf(value);
                    yield first;
                }
                case "CATEGORIE" -> {
                    if (workbook != Workbook.EXPENSES || value.isEmpty()) {
                        throw invalid(i);
                    }
                    yield categories.put(line(parts[1], i), value) == null;
                }
                case "GARDER" -> kept.add(new Key(workbook, line(parts[1], i)));
                case "EXCLURE" -> {
                    if ((workbook != Workbook.INCOMES && workbook != Workbook.EXPENSES) || value.isEmpty()) {
                        throw invalid(i);
                    }
                    yield excluded.add(new Key(workbook, line(parts[1], i)));
                }
                default -> throw invalid(i);
            };
            if (!fresh) {
                throw new ImportUsageException("decisions.csv, ligne " + (i + 1) + " : décision en double");
            }
        }
        return new Decisions(monthly, categories, kept, excluded);
    }

    private static int line(String text, int index) {
        if (!text.strip().matches("[1-9][0-9]{0,5}")) {
            throw invalid(index);
        }
        return Integer.parseInt(text.strip());
    }

    private static ImportUsageException invalid(int index) {
        return new ImportUsageException("decisions.csv, ligne " + (index + 1) + " : décision invalide");
    }
}
