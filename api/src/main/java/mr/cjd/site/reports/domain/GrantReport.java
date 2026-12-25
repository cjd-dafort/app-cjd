package mr.cjd.site.reports.domain;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Rapport d'une subvention pour son bailleur (US3, FR-006) : la subvention et ses chiffres, toutes ses opérations
 * rattachées, par date puis par ordre d'enregistrement (une annulée reste listée mais ne compte pas, research R-03) et les dépenses qui comptent, par catégorie.
 */
public record GrantReport(GrantService.View grant, List<Line> transactions, List<AnnualReport.AmountLine> byCategory) {

    /**
     * Une opération rattachée. {@code receiptNumber} : « J-01 », numéro du justificatif d'une dépense dans ce rapport,
     * le même à l'écran, en PDF et en Excel (SPEC 015.1, FR-007) ; {@code null} pour une recette ou sans justificatif.
     * {@code receiptReference} : référence permanente, « J- » suivi des 8 derniers caractères hexadécimaux de
     * l'identifiant du justificatif (partie aléatoire de l'UUID v7), pour le retrouver dans la caisse.
     */
    public record Line(
            UUID id,
            LocalDate date,
            String type,
            String label,
            String category,
            long amount,
            String status,
            boolean counted,
            String receiptReference,
            UUID receiptId,
            String receiptNumber,
            String receiptContentType) {}

    public static String receiptReference(UUID receiptId) {
        if (receiptId == null) {
            return null;
        }
        var hex = receiptId.toString().replace("-", "");
        return "J-" + hex.substring(hex.length() - 8).toUpperCase(java.util.Locale.ROOT);
    }
}
