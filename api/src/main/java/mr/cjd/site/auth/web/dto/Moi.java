package mr.cjd.site.auth.web.dto;

import java.util.UUID;
import mr.cjd.site.auth.domaine.Role;
import mr.cjd.site.auth.domaine.Utilisateur;

public record Moi(UUID id, String nom, String initiales, Role role, boolean aMotDePasse) {

    public static Moi depuis(Utilisateur utilisateur) {
        return new Moi(
                utilisateur.getId(),
                utilisateur.getNom(),
                utilisateur.initiales(),
                utilisateur.getRole(),
                utilisateur.getMotDePasseHash() != null);
    }
}
