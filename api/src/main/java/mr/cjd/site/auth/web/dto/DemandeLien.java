package mr.cjd.site.auth.web.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record DemandeLien(
        @NotBlank(message = "Saisissez votre adresse e-mail") @Email(message = "Adresse e-mail invalide") String email) {

    /** Les espaces autour de l'adresse sont retirés avant la validation (cas limite de la spec). */
    public DemandeLien {
        email = email == null ? null : email.strip();
    }
}
