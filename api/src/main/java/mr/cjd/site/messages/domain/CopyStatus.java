package mr.cjd.site.messages.domain;

/** État de la copie e-mail : à envoyer, envoyée, échec définitif, ou non tentée (aucune adresse de réception). */
public enum CopyStatus {
    PENDING,
    SENT,
    FAILED,
    SKIPPED
}
