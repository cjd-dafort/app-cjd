package mr.cjd.site.members.api;

import java.util.List;

/**
 * Chiffres anonymes des cotisations d'un exercice pour les autres modules (SPEC 015, US4) : compteurs par statut et
 * totaux, mêmes règles que le suivi des cotisations (SPEC 014/022). Jamais de nom ni de ligne par membre.
 */
public interface DueFigures {

    /** Statut (valeur de {@code DueStatus}), libellé français, nombre de membres actifs. */
    record StatusCount(String status, String label, long count) {}

    record Summary(
            int fiscalYear,
            boolean amountKnown,
            List<StatusCount> counts,
            long collected,
            long expectedToDate,
            long expected,
            long remainingDue,
            int memberCount) {}

    /** Exercice désigné par son année de début ; statuts dans l'ordre À jour, Partiel, En retard, Exempté, à confirmer. */
    Summary summary(int fiscalYear);
}
