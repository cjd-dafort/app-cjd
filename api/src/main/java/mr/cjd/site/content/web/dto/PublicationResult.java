package mr.cjd.site.content.web.dto;

import java.util.List;

/** Réponse de la publication : l'accroche publiée et les avertissements non bloquants (arabe incomplet, FR-009). */
public record PublicationResult(HeroAdmin hero, List<Warning> warnings) {

    public record Warning(String field, String message) {}
}
