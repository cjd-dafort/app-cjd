package mr.cjd.site.auth.web.dto;

import jakarta.validation.constraints.NotBlank;

public record Identifiants(
        @NotBlank(message = "Saisissez votre adresse e-mail")
        String email,

        @NotBlank(message = "Saisissez votre mot de passe") String motDePasse) {

    /** Les espaces autour de l'adresse sont retirés ; le mot de passe est conservé tel quel. */
    public Identifiants {
        email = email == null ? null : email.strip();
    }
}
