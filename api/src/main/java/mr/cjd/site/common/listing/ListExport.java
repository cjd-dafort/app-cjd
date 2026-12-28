package mr.cjd.site.common.listing;

import java.util.List;

/**
 * Liste à exporter (SPEC 011.2, R-08) : chaque module fournit ses colonnes et ses valeurs, {@link ListWorkbook} et
 * {@link ListPdf} écrivent le fichier. Une valeur est un texte, un nombre entier, une date ou {@code null}.
 */
public record ListExport(String title, String subtitle, List<Column> columns, List<List<Object>> rows) {

    /** Plafond commun : au-delà, l'export est refusé plutôt que tronqué. */
    public static final int MAX_ROWS = 10_000;

    /** {@code width} : largeur relative de la colonne. */
    public record Column(String label, double width, Type type) {}

    public enum Type {
        TEXT,
        NUMBER,
        DATE
    }
}
