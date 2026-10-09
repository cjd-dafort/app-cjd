package mr.cjd.site.parametres.web.dto;

import java.time.Instant;
import mr.cjd.site.parametres.domaine.TypeParametre;

/** Un paramètre pour l'écran d'administration (contrat : contracts/parametres-api.yaml). */
public record ParametreAdmin(
        String cle,
        TypeParametre type,
        boolean obligatoire,
        boolean sensible,
        String valeur,
        String affichage,
        String repere,
        boolean aCompleter,
        String modifiePar,
        Instant modifieLe) {}
