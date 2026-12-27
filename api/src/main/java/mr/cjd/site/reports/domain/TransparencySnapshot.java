package mr.cjd.site.reports.domain;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.List;

/**
 * Synthèse calculée, bilingue (colonne {@code published} une fois figée, data-model) : uniquement des montants agrégés,
 * des intitulés et des textes. Aucun identifiant interne, nom de personne, justificatif ni montant d'opération.
 */
public record TransparencySnapshot(
        int fiscalYear,
        String label,
        String publishedOn,
        Amounts income,
        Amounts expenses,
        int directShare,
        long remaining,
        List<Funder> funders,
        int donationCount,
        TransparencyTexts fr,
        TransparencyTexts ar,
        List<String> languages) {

    public record Part(String labelFr, String labelAr, long amount, int percent) {}

    public record Amounts(long total, List<Part> parts) {}

    public record Funder(String name, String logoUrl) {}

    /** Mêmes chiffres (montants, parts, bailleurs, dons), quels que soient la date et les textes. */
    public boolean sameFigures(TransparencySnapshot other) {
        return other != null
                && income.equals(other.income)
                && expenses.equals(other.expenses)
                && directShare == other.directShare
                && remaining == other.remaining
                && funders.equals(other.funders)
                && donationCount == other.donationCount;
    }

    /**
     * Empreinte de tout ce qui serait publié, hors date (SPEC 015.2, R-01) : l'écran la renvoie à la publication, qui est
     * refusée si le calcul a changé entre-temps.
     */
    public String token() {
        var content = List.of(
                        fiscalYear,
                        label,
                        income,
                        expenses,
                        directShare,
                        remaining,
                        funders,
                        donationCount,
                        fr,
                        ar,
                        languages)
                .toString();
        try {
            var digest = MessageDigest.getInstance("SHA-256").digest(content.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Date de publication au format ISO (« 2026-09-15 »), stockée telle quelle dans la copie figée. */
    TransparencySnapshot publishedOn(LocalDate date) {
        return new TransparencySnapshot(
                fiscalYear,
                label,
                date.toString(),
                income,
                expenses,
                directShare,
                remaining,
                funders,
                donationCount,
                fr,
                ar,
                languages);
    }
}
