package mr.cjd.site.parametres.api;

import java.util.Map;

/** Paramètres publics dans une langue, par clé publique ({@code siege} et {@code nom} déjà résolus). */
public record ParametresPublics(Map<String, ValeurPublique> parametres) {}
