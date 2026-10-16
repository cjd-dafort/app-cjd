package mr.cjd.site.auth.web.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import mr.cjd.site.auth.domain.LinkReason;

/** @param motif absent = connexion ; {@code PASSWORD_RESET} pour « Mot de passe oublié ? » */
public record LinkRequest(
        @NotBlank(message = "Saisissez votre adresse e-mail")
        @Email(message = "Adresse e-mail invalide")
        @Size(max = 254, message = "Adresse e-mail trop longue")
        String email,

        LinkReason reason) {

    /** Les espaces autour de l'adresse sont retirés avant la validation (cas limite de la spec). */
    public LinkRequest {
        email = email == null ? null : email.strip();
        reason = reason == null ? LinkReason.LOGIN : reason;
    }
}
