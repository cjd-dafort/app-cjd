package mr.cjd.site.medias.api;

/**
 * Un contenu qui utilise un média (par exemple {@code ACTION}, {@code "42"}, « Distribution de fournitures »).
 * Le libellé est celui que lit le bureau dans le message de refus de suppression.
 */
public record UsageMedia(String type, String contenuId, String libelle) {}
