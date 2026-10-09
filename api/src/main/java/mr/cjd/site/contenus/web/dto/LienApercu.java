package mr.cjd.site.contenus.web.dto;

import java.time.Instant;

/** Adresse d'aperçu de la version de travail et instant où elle cesse de fonctionner. */
public record LienApercu(String url, Instant expireLe) {}
