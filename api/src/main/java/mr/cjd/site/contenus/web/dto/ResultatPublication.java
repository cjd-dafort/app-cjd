package mr.cjd.site.contenus.web.dto;

import java.util.List;

/** Réponse de la publication : l'accroche publiée et les avertissements non bloquants (arabe incomplet, FR-009). */
public record ResultatPublication(AccrocheAdmin accroche, List<Avertissement> avertissements) {

    public record Avertissement(String champ, String message) {}
}
