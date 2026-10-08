package mr.cjd.site.auth.web.dto;

import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.auth.domaine.MethodeConnexion;
import mr.cjd.site.auth.domaine.Role;
import mr.cjd.site.auth.domaine.StatutUtilisateur;
import mr.cjd.site.auth.domaine.Utilisateur;

/** Ligne de la liste des utilisateurs (FR-008) ; ne contient jamais le hash du mot de passe. */
public record UtilisateurDto(
        UUID id,
        String nom,
        String initiales,
        String email,
        Role role,
        StatutUtilisateur statut,
        MethodeConnexion methodeConnexion,
        Instant derniereActivite) {

    public static UtilisateurDto depuis(Utilisateur u) {
        return new UtilisateurDto(
                u.getId(),
                u.getNom(),
                u.initiales(),
                u.getEmail(),
                u.getRole(),
                u.getStatut(),
                u.methodeConnexion(),
                u.getDerniereActivite());
    }
}
