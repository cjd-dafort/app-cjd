package mr.cjd.site.members.domain;

import java.util.Objects;
import java.util.stream.Stream;

/**
 * Photo d'un membre (SPEC 021.2) : l'image affichée (4:5), l'original dont elle vient et le cadrage choisi. Une photo
 * carrée de la SPEC 021 n'a ni original ni cadrage : elle est elle-même l'original.
 */
public record MemberPhoto(String key, String originalKey, Crop crop) {

    /** Zone en pixels de l'original redressé. */
    public record Crop(int x, int y, int w, int h) {}

    static final MemberPhoto NONE = new MemberPhoto(null, null, null);

    public String source() {
        return originalKey != null ? originalKey : key;
    }

    Stream<String> files() {
        return Stream.of(key, originalKey).filter(Objects::nonNull);
    }
}
