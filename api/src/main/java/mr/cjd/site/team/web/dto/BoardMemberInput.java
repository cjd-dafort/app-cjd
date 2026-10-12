package mr.cjd.site.team.web.dto;

import java.util.UUID;

/** Saisie d'un membre (contracts/team-api.yaml). {@code version} est absente à la création. Règles : {@code TeamValidation}. */
public record BoardMemberInput(Integer version, String name, RoleText role, UUID portraitId) {

    public record RoleText(String fr, String ar) {}

    public String roleFr() {
        return role == null ? null : role.fr();
    }

    public String roleAr() {
        return role == null ? null : role.ar();
    }
}
