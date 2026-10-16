package mr.cjd.site.auth.web.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import mr.cjd.site.auth.domain.Role;

public record Invitation(
        @NotBlank(message = "Saisissez le nom du membre")
        @Size(max = 100, message = "Le nom ne doit pas dépasser 100 caractères")
        String name,

        @NotBlank(message = "Saisissez l'adresse e-mail") @Email(message = "Adresse e-mail invalide")
        String email,

        @NotNull(message = "Choisissez un rôle") Role role) {

    /** Espaces autour du nom et de l'adresse retirés avant la validation. */
    public Invitation {
        name = name == null ? null : name.strip();
        email = email == null ? null : email.strip();
    }
}
