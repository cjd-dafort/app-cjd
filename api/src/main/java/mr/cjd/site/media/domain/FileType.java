package mr.cjd.site.media.domain;

/** Type réel d'un fichier reçu, reconnu à ses octets (jamais à son nom ni à son {@code Content-Type}). */
public enum FileType {
    JPEG("image/jpeg", "jpg"),
    PNG("image/png", "png"),
    WEBP("image/webp", "webp"),
    SVG("image/svg+xml", "svg");

    private final String typeMime;
    private final String extension;

    FileType(String typeMime, String extension) {
        this.typeMime = typeMime;
        this.extension = extension;
    }

    public String typeMime() {
        return typeMime;
    }

    public String extension() {
        return extension;
    }
}
