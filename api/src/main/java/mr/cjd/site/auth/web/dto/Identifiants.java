package mr.cjd.site.auth.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record Identifiants(
        @NotBlank(message = "Saisissez votre adresse e-mail") @Size(max = 254, message = "Adresse e-mail trop longue")
        String email,

        @NotBlank(message = "Saisissez votre mot de passe") @Size(max = 128, message = "Mot de passe trop long")
        String motDePasse) {

    /** Les espaces autour de l'adresse sont retirés ; le mot de passe est conservé tel quel. */
    public Identifiants {
        email = email == null ? null : email.strip();
    }
}
