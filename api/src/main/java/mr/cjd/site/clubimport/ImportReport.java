package mr.cjd.site.clubimport;

import java.io.PrintStream;
import java.util.List;
import java.util.Map;

/**
 * Résultat du contrôle. Il ne cite que fichier, ligne et code : jamais un nom, un téléphone ni un montant individuel
 * (FR-011, FR-013). Les totaux ne vont qu'à l'écran.
 */
record ImportReport(List<Anomaly> anomalies, List<Decisions.Key> excluded, Map<Workbook, Totals> totals) {

    record Anomaly(Workbook workbook, int line, AnomalyCode code, boolean accepted) {

        boolean blocks() {
            return code.blocking && !accepted;
        }

        @Override
        public String toString() {
            return workbook.fileName + ":" + line + " " + code;
        }
    }

    /** {@code written} : total inscrit dans le classeur ; nul s'il manque. */
    record Totals(int read, int loaded, long computed, long loadedAmount, Long written) {}

    boolean blocked() {
        return anomalies.stream().anyMatch(Anomaly::blocks);
    }

    void print(PrintStream out) {
        for (var anomaly : anomalies) {
            out.println(anomaly + (anomaly.accepted() ? " (gardée)" : anomaly.blocks() ? " (bloquante)" : ""));
        }
        excluded.forEach(key -> out.println(key.workbook().fileName + ":" + key.line() + " EXCLURE"));
        out.printf("%-12s %6s %8s %12s %12s %8s%n", "Fichier", "Lues", "Retenues", "Total lu", "Retenu", "Écart");
        totals.forEach((workbook, t) -> out.printf(
                "%-12s %6d %8d %12d %12d %8s%n",
                workbook.fileName,
                t.read(),
                t.loaded(),
                t.computed(),
                t.loadedAmount(),
                t.written() == null ? "?" : Long.toString(t.computed() - t.written())));
    }
}
