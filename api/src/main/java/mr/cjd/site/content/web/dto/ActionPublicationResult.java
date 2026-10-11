package mr.cjd.site.content.web.dto;

import java.util.List;

/**
 * Réponse de la publication : l'action publiée, les avertissements non bloquants (arabe incomplet) et les titres des
 * actions qui ont perdu la mise en avant (FR-008).
 */
public record ActionPublicationResult(
        ActionAdmin action, List<PublicationResult.Warning> warnings, List<String> unfeatured) {}
