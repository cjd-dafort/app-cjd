package mr.cjd.site.reports.infra;

/** Libellés français du rapport d'une subvention, communs au PDF et au classeur (SPEC 015.1). */
final class GrantReportLabels {

    static final String NO_RECEIPT = "Sans justificatif";

    private GrantReportLabels() {}

    static String type(String type) {
        return switch (type) {
            case "INCOME" -> "Recette";
            case "EXPENSE" -> "Dépense";
            default -> type;
        };
    }

    static String status(String status) {
        return switch (status) {
            case "PENDING" -> "À valider";
            case "VALIDATED" -> "Validée";
            case "REJECTED" -> "Refusée";
            case "CANCELLED" -> "Annulée";
            default -> status;
        };
    }
}
