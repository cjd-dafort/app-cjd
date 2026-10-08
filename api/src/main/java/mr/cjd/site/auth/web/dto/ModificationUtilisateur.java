package mr.cjd.site.auth.web.dto;

import mr.cjd.site.auth.domaine.Role;
import mr.cjd.site.auth.domaine.StatutUtilisateur;

/**
 * Modification partielle : {@code role} pour changer de rôle ; {@code statut} = {@code DESACTIVE} pour désactiver,
 * {@code ACTIF} pour réactiver. Le statut {@code INVITE} n'est pas modifiable à la main.
 */
public record ModificationUtilisateur(Role role, StatutUtilisateur statut) {}
