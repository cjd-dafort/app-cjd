package mr.cjd.site.dashboard.domain;

import java.util.UUID;

/** La personne qui ouvre le tableau de bord et son rôle : c'est lui qui décide ce que l'API calcule (R-04). */
public record Viewer(UUID id, Role role) {

    public enum Role {
        ADMIN,
        EDITOR,
        TREASURER
    }

    public boolean editorial() {
        return role == Role.ADMIN || role == Role.EDITOR;
    }

    public boolean admin() {
        return role == Role.ADMIN;
    }

    public boolean treasurer() {
        return role == Role.TREASURER;
    }
}
