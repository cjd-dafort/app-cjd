package mr.cjd.site.auth.infra;

/**
 * Libellé lisible « Navigateur · Système » tiré du User-Agent abrégé stocké à l'ouverture de la session (R-04).
 * Analyseur volontairement léger, sans dépendance. Renvoie une chaîne vide si rien n'est reconnu : l'interface affiche
 * alors un libellé générique (rien d'inventé).
 */
public final class DeviceLabel {

    private DeviceLabel() {}

    public static String of(String userAgent) {
        if (userAgent == null || userAgent.isBlank() || userAgent.equals("unknown")) {
            return "";
        }
        var browser = browser(userAgent);
        var system = system(userAgent);
        if (browser.isEmpty()) {
            return system;
        }
        return system.isEmpty() ? browser : browser + " · " + system;
    }

    private static String browser(String ua) {
        if (ua.contains("Edg/") || ua.contains("Edge/") || ua.contains("EdgA/") || ua.contains("EdgiOS/")) {
            return "Edge";
        }
        if (ua.contains("Firefox/") || ua.contains("FxiOS/")) {
            return "Firefox";
        }
        if (ua.contains("Chrome/") || ua.contains("CriOS/") || ua.contains("Chromium/")) {
            return "Chrome";
        }
        if (ua.contains("Safari/")) {
            return "Safari";
        }
        return "";
    }

    private static String system(String ua) {
        if (ua.contains("Android")) {
            return "Android";
        }
        if (ua.contains("iPhone") || ua.contains("iPad") || ua.contains("iPod")) {
            return "iOS";
        }
        if (ua.contains("Windows")) {
            return "Windows";
        }
        if (ua.contains("Macintosh") || ua.contains("Mac OS X")) {
            return "macOS";
        }
        if (ua.contains("Linux") || ua.contains("X11")) {
            return "Linux";
        }
        return "";
    }
}
