package mr.cjd.site.dashboard.domain;

import java.time.Instant;

/** Une ligne du fil ou du journal : prénom ou nom de l'auteur, libellé enregistré par le module, date. */
public record ActivityEntry(String actorName, String label, String contentType, Instant at) {}
