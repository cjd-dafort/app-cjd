package mr.cjd.site.messages.web.dto;

import java.util.List;
import mr.cjd.site.messages.domain.MessageService.StatusChange;

/** Statut d'avant de chaque message changé : de quoi annuler. */
public record StatusChanges(List<StatusChange> changed) {}
