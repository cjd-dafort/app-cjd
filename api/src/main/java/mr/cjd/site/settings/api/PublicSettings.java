package mr.cjd.site.settings.api;

import java.util.Map;

/** Paramètres publics dans une langue, par clé publique ({@code headquarters} et {@code name} déjà résolus). */
public record PublicSettings(Map<String, PublicValue> settings) {}
