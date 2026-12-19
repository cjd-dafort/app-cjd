package mr.cjd.site.auth.web.dto;

import jakarta.validation.constraints.NotNull;

/** Nouveau nom affiché ; le service le rogne puis exige 1 à 100 caractères (FR-004). */
public record ProfileUpdate(
        @NotNull(message = "Saisissez votre nom") String name) {}
