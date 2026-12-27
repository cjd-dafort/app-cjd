package mr.cjd.site.team.web.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.team.domain.BoardMember;

/** Statut de plusieurs membres à la fois (SPEC 033) ; {@code order}, facultatif, rétablit l'ordre des actifs. */
public record BulkStatusRequest(
        @NotEmpty(message = "La sélection est vide") @Size(max = 500, message = "Liste trop longue")
        List<@NotNull @Valid Item> items,

        @NotNull(message = "Le statut est obligatoire") BoardMember.Status status,
        @Size(max = 500, message = "Liste trop longue") List<UUID> order) {

    public record Item(
            @NotNull(message = "L'identifiant est obligatoire")
            UUID id,

            @NotNull(message = "La version est obligatoire") Integer version) {}
}
