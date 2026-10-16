package mr.cjd.site.media.api;

import java.time.Instant;

/** Un fichier présent dans le stockage : sa clé et la date de sa dernière modification. */
public record StoredKey(String key, Instant updatedAt) {}
