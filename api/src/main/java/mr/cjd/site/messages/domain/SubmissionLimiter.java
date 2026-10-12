package mr.cjd.site.messages.domain;

/** Limite le nombre d'envois du formulaire par adresse IP (R-04). */
public interface SubmissionLimiter {

    /** Réserve un envoi pour cette IP ; {@code false} si la limite de l'heure glissante est atteinte. */
    boolean tryAcquire(String ip);
}
