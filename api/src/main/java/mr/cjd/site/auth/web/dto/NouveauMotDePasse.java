package mr.cjd.site.auth.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Minimum de 10 caractères (US4.2) ; le plafond évite qu'un corps géant ne serve à saturer le hachage. */
public record NouveauMotDePasse(
        @NotBlank(message = "Saisissez un mot de passe")
                @Size(min = 10, message = "Le mot de passe doit contenir au moins 10 caractères")
                @Size(max = 128, message = "Le mot de passe ne doit pas dépasser 128 caractères")
                String motDePasse) {}
