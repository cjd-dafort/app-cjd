package mr.cjd.site.auth.web.dto;

import mr.cjd.site.auth.domaine.ConsommationLienService.Destination;

public record ConnexionReussie(Moi utilisateur, Destination destination) {}
