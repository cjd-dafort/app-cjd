package mr.cjd.site.content.web.dto;

import java.util.List;

/** Réponse de la publication du constat : la version publiée et les avertissements non bloquants (arabe incomplet). */
public record FindingsPublicationResult(FindingsAdmin findings, List<PublicationResult.Warning> warnings) {}
