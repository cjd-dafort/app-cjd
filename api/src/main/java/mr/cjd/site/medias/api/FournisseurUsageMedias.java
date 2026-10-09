package mr.cjd.site.medias.api;

import java.util.List;
import java.util.UUID;

/**
 * Contrat d'usage des médias (R-10). <b>Chaque module de contenu</b> (SPEC 004, 006, 007, 010 ; {@code parametres}
 * lorsque son logo sera branché sur les médias) déclare un bean qui dit quels contenus utilisent un média. Le module
 * {@code medias} les interroge sans connaître les contenus : il refuse de supprimer un média utilisé (FR-011) et
 * supprime seul, après 30 jours, un média que plus personne n'utilise (FR-016).
 *
 * <p>Un brouillon qui référence un média compte comme un usage.
 */
public interface FournisseurUsageMedias {

    /** Contenus qui utilisent ce média ; liste vide s'il n'est pas utilisé par ce module. */
    List<UsageMedia> usagesDe(UUID mediaId);
}
