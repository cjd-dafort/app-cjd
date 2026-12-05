package mr.cjd.site.media.api;

/** Un document privé enregistré : sa clé de stockage, son type ({@code image/jpeg} ou {@code application/pdf}), son poids. */
public record StoredDocument(String key, String contentType, long size) {}
