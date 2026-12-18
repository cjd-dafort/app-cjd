package mr.cjd.site.media.domain;

/** Format d'un cadrage, largeur sur hauteur ({@code 16:9}, {@code 3:2}, {@code 1:1}). SPEC 003.1. */
public record Ratio(int w, int h) {

    public static final Ratio WIDE = new Ratio(16, 9);
    public static final Ratio LANDSCAPE = new Ratio(3, 2);
    public static final Ratio SQUARE = new Ratio(1, 1);

    public Ratio {
        if (w <= 0 || h <= 0) {
            throw new IllegalArgumentException("Format invalide : " + w + ":" + h);
        }
    }

    /** Hauteur exacte (non arrondie) d'une zone de cette largeur. */
    public double heightFor(int width) {
        return (double) width * h / w;
    }

    /** Vrai si {@code width × height} respecte ce format à un pixel près (arrondi). */
    public boolean matches(int width, int height) {
        return Math.abs(height - heightFor(width)) <= 1.0;
    }

    /** « 16:9 » */
    @Override
    public String toString() {
        return w + ":" + h;
    }
}
