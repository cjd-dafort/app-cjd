package mr.cjd.site.auth.domaine;

/** Demande d'envoi d'un lien par e-mail, traitée après validation de la transaction. */
public record LienAEnvoyer(String email, String nom, TypeJeton type, String jeton) {}
