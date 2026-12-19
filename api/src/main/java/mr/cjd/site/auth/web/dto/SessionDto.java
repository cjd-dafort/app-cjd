package mr.cjd.site.auth.web.dto;

import java.time.Instant;

/** Session du compte connecté ; `id` est opaque (jamais l'identifiant du cookie). `device` vide : libellé générique. */
public record SessionDto(String id, String device, Instant lastActivity, Instant createdAt, boolean current) {}
