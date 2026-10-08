package mr.cjd.site.auth.web.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import mr.cjd.site.auth.domaine.MotifLien;

/** @param motif absent = connexion ; {@code REINITIALISATION} pour « Mot de passe oublié ? » */
public record DemandeLien(
        @NotBlank(message = "Saisissez votre adresse e-mail")
        @Email(message = "Adresse e-mail invalide")
        @Size(max = 254, message = "Adresse e-mail trop longue")
        String email,

        MotifLien motif) {

    /** Les espaces autour de l'adresse sont retirés avant la validation (cas limite de la spec). */
    public DemandeLien {
        email = email == null ? null : email.strip();
        motif = motif == null ? MotifLien.CONNEXION : motif;
    }
}
