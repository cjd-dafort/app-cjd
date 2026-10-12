package mr.cjd.site.messages.domain;

/** Réduit une adresse IP avant de la journaliser : /24 pour IPv4, /48 pour IPv6 (R-04, R-05). */
final class Anonymity {

    private Anonymity() {}

    static String truncate(String ip) {
        if (ip == null || ip.isBlank()) {
            return "inconnue";
        }
        if (ip.contains(":")) {
            var parts = ip.split(":");
            return String.join(":", java.util.Arrays.copyOf(parts, Math.min(3, parts.length))) + "::/48";
        }
        var parts = ip.split("\\.");
        return parts.length == 4 ? parts[0] + "." + parts[1] + "." + parts[2] + ".0/24" : "inconnue";
    }
}
