# Feature Specification: Backoffice installable (PWA)

**Feature Branch**: `018-pwa-backoffice`
**Created**: 2026-12-04
**Status**: Implemented
**Input**: `docs/specs-input/018-pwa-backoffice/spec-input.md`

## Maquettes de référence

Aucune nouvelle planche. L’icône et l’écran de lancement utilisent les couleurs du club : bleu nuit `#0A2A5E` et or `#F5B400`.

## User Scenarios & Testing

### User Story 1 - Installer le backoffice (Priority: P1)

**Why this priority**: Le backoffice doit être accessible depuis l’écran d’accueil sur les téléphones du bureau.

**Independent Test**: Sur Chrome Android, ouvrir `/admin/`, choisir « Installer », puis lancer l’application installée.

**Acceptance Scenarios**:

1. Given `/admin/` est ouvert, When le navigateur évalue l’installabilité, Then le manifeste, les icônes 192, 512 et maskable, et le service worker sont valides.
2. Given l’application installée est ouverte sans réseau, When elle démarre, Then la coque s’affiche avec « Hors connexion » sans donnée métier issue du cache.

### Edge Cases

- Une mise à jour disponible invite l’utilisateur à recharger.
- Une session expirée redirige vers la connexion.
- iOS affiche l’action « Ajouter à l’écran d’accueil ».
- Aucun cache des réponses `/api/admin/**`, `/api/**`, `/media/**` ou des justificatifs.

## Requirements

### Functional Requirements

- FR-001: Le backoffice DOIT fournir un manifeste avec nom, couleurs, icônes, `start_url=/admin/` et `scope=/admin/`, ainsi qu’une `theme-color`.
- FR-002: Le service worker DOIT mettre en cache uniquement la coque statique.
- FR-003: Les données métier ne DOIVENT jamais être servies depuis le cache hors ligne.
- FR-004: Une mise à jour disponible DOIT inviter l’utilisateur à recharger.
- FR-005: iOS DOIT recevoir une indication pour « Ajouter à l’écran d’accueil ».

## Success Criteria

- SC-001: Lighthouse réussit le contrôle « installable ».
- SC-002: Aucun cache ne contient une réponse `/api/**` ou `/media/**`.
- SC-003: Hors ligne, l’application affiche uniquement la coque et l’état « Hors connexion ».
- SC-004: Les NFR-01 à NFR-03 ne connaissent aucune régression.

## Assumptions

- La PWA est une SPA installable, pas une application native.
- Le backoffice reste accessible à l’utilisateur uniquement avec une session valide.
- Les assets statiques sont les seuls contenus hors ligne.