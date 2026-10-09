package mr.cjd.site.medias.api;

import java.time.Instant;

/** Un fichier présent dans le stockage : sa clé et la date de sa dernière modification. */
public record CleStockee(String cle, Instant modifieLe) {}
