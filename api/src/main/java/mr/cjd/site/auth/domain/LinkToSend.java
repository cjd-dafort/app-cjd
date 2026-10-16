package mr.cjd.site.auth.domain;

/** Demande d'envoi d'un lien par e-mail, traitée après validation de la transaction. */
public record LinkToSend(String email, String name, TokenType type, String token) {}
