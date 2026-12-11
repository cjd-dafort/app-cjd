package mr.cjd.site.reports.domain;

import java.util.List;
import java.util.UUID;

/** Groupe public de dépenses : intitulé FR et AR (≤ 80 caractères) et catégories de dépense réunies. */
public record ExpenseGroup(String labelFr, String labelAr, List<UUID> categoryIds) {}
