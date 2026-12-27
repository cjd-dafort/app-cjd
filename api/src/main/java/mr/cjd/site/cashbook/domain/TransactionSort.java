package mr.cjd.site.cashbook.domain;

import java.util.Locale;

/** Tri de la liste des opérations (SPEC 011.2) : colonne d'une liste fermée et sens ; « DATE,desc » par défaut. */
public record TransactionSort(Column column, boolean ascending) {

    public enum Column {
        DATE,
        LABEL,
        CATEGORY,
        ACCOUNT,
        AMOUNT,
        STATUS
    }

    public static final TransactionSort NEWEST = new TransactionSort(Column.DATE, false);

    /** Lit {@code <colonne>,<asc|desc>} ; vide : la plus récente en premier. */
    public static TransactionSort parse(String value) {
        if (value == null || value.isBlank()) {
            return NEWEST;
        }
        var parts = value.split(",", -1);
        if (parts.length == 2 && (parts[1].equals("asc") || parts[1].equals("desc"))) {
            for (var column : Column.values()) {
                if (column.name().equals(parts[0].toUpperCase(Locale.ROOT))) {
                    return new TransactionSort(column, parts[1].equals("asc"));
                }
            }
        }
        throw CashErrors.field("sort", "Tri inconnu");
    }
}
