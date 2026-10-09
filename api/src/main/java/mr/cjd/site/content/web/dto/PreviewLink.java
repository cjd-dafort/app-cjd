package mr.cjd.site.content.web.dto;

import java.time.Instant;

/** Adresse d'aperçu de la version de travail et instant où elle cesse de fonctionner. */
public record PreviewLink(String url, Instant expiresAt) {}
