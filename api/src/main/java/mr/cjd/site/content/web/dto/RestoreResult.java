package mr.cjd.site.content.web.dto;

import java.util.List;

/**
 * Résultat d'une restauration : l'action rechargée, {@code unchanged} si la version était déjà la version de travail
 * (rien n'est écrit), et les avertissements (photo disparue de la médiathèque).
 */
public record RestoreResult(ActionAdmin action, boolean unchanged, List<Warning> warnings) {

    /** Avertissement non bloquant ; {@code code} vaut {@code PHOTO_MISSING}. */
    public record Warning(String code, String message) {}
}
