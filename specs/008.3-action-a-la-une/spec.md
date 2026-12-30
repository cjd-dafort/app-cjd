# Feature Specification: Action à la une en grand format (SPEC 008.3)

**Feature Branch**: `008.3-action-a-la-une`
**Created**: 2026-12-30
**Status**: Implemented
**Input**: `docs/specs-input/008.3-action-a-la-une/spec-input.md`
**Spec parente**: SPEC 008 (US4), SPEC 006 (US2)

## Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Section « Nos actions » (FR) | `Main` (#actions) | `Desktop` (#actions) |
| Section « Nos actions » (AR) | `Mobile-AR` (#actions) | `Desktop-AR` (#actions) |

## User Scenarios & Testing

### US1 — Repérer l'action la plus importante de l'année (P2, visiteur)

**Independent Test** : mettre une action à la une dans le backoffice ; elle ouvre l'onglet de son année en grand format.

1. **Given** une année avec une action à la une, **When** je l'ouvre, **Then** elle est en tête : sur ordinateur, la
   photo (16:9, recadrée plus haut si le texte la dépasse, comme la planche) et le texte sont côte à côte ; sur téléphone, la photo est au-dessus du texte.
2. **When** je passe en arabe, **Then** la photo et le texte échangent leur place.
3. **Given** une année sans action à la une, **Then** toutes ses actions s'affichent en cartes de même taille.

## Requirements

- **FR-001** : la mise en avant suit l'ordre de lecture : elle reste la première dans le code de la page.
- **FR-002** : la photo utilise le cadrage choisi dans le backoffice (SPEC 003.1).
- **FR-003** : l'aperçu du backoffice montre la même carte (SPEC 006.3, FR-003).

## Hypothèses

- Une action à la une sans photo garde son texte sur toute la largeur ; l'aperçu du backoffice, lui, montre à sa
  place le cadre « Aucune photo », pour que la carte garde sa forme.
- Les colonnes gardent le rapport de la planche (640 / 560 à 1440 px) quand l'écran est plus étroit.
- Fidélité à la planche (décision du 2026-12-30) : toute la section « Nos actions » reprend les tailles, interlignages,
  hauteurs de photo et onglets (actif marine) des quatre planches, y compris sur les cartes ordinaires.
