# Specification Quality Checklist: Membres et cotisations

**Purpose**: Valider la complétude et la qualité de la spec avant la planification
**Created**: 2026-11-01
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] Pas de détail d'implémentation dans la spec (les choix techniques sont dans plan.md)
- [x] Centrée sur la valeur pour l'utilisateur et le bureau
- [x] Écrite pour des non-techniciens
- [x] Toutes les sections obligatoires remplies

## Requirement Completeness

- [x] Aucun marqueur [NEEDS CLARIFICATION] : les points ouverts sont tranchés par une hypothèse listée dans *Assumptions*, ou marqués `[À CONFIRMER]` quand la donnée manque (règle « rien d'inventé »)
- [x] Exigences testables et sans ambiguïté
- [x] Critères de succès mesurables
- [x] Scénarios d'acceptation définis pour chaque user story
- [x] Cas limites identifiés
- [x] Périmètre borné
- [x] Dépendances et hypothèses identifiées

## Feature Readiness

- [x] Chaque exigence fonctionnelle a un critère d'acceptation
- [x] Les user stories couvrent les parcours principaux
- [x] Les critères de succès correspondent aux objectifs

## Notes

- 2026-12-06 (`/speckit-specify`, mise à jour) : SC-003 reformulé sans chemins d'API (critère indépendant de la technique ; chemins anglais à fixer dans plan.md, ADR-0008) ; ajout de FR-009 (mobile et ordinateur à égalité, constitution II) et SC-005 ; FR-010 rend explicite le refus de suppression ; statuts nommés par leur libellé. Toutes les rubriques passent.
