# Feature Specification: Backoffice installable (PWA)

**Feature Branch**: `018-pwa-backoffice`

**Created**: 2026-11-01

**Status**: Draft

**Input**: `docs/specs-input/018-pwa-backoffice/spec-input.md` (SPEC 018, priorité P2, dépend de SPEC 016). Origine : spec fonctionnelle v1.2, §3.1 (« installable sur le téléphone »).

## Maquettes de référence *(mandatory for UI features)*

Aucune nouvelle planche. L'icône et l'écran de lancement reprennent les couleurs du club : bleu nuit `#0A2A5E`, or `#F5B400`. L'écran installé reprend la coque du backoffice (SPEC 016) ; la parité mobile et desktop reste celle de SPEC 016.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Installer le backoffice sur l'écran d'accueil (Priority: P1)

Un membre du bureau installe le backoffice sur son téléphone. L'icône ouvre le backoffice en plein écran, sur sa page d'accueil.

**Why this priority**: c'est l'usage principal visé par la spec fonctionnelle ; le bureau travaille surtout depuis son téléphone.

**Independent Test**: sur Chrome Android, le navigateur propose « Installer » ; l'icône ouvre `/admin/` en plein écran.

**Acceptance Scenarios**:

1. **Given** l'utilisateur ouvre `/admin/`, **When** le navigateur évalue l'installabilité, **Then** le manifeste, les icônes (192, 512 et maskable) et le service worker sont valides.
2. **Given** l'application installée, **When** elle est lancée sans réseau, **Then** la coque s'affiche avec le message « Hors connexion » et aucune donnée métier n'est servie depuis le cache.

---

### Edge Cases

- Mise à jour de version : l'utilisateur est invité à recharger la page pour appliquer la nouvelle version.
- Session expirée dans l'application installée : retour à l'écran de connexion, sans donnée mise en cache.
- iOS : l'installation se fait par « Ajouter à l'écran d'accueil » ; le manifeste et l'icône doivent rester valides pour ce cas.
- Aucune réponse de `/api/admin/**`, de `/media/**` ni des justificatifs n'est mise en cache.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le backoffice DOIT fournir un manifeste web (nom, couleurs, icônes, `start_url` `/admin/`, `scope`) et une balise `theme-color`.
- **FR-002**: Le service worker DOIT mettre en cache uniquement la coque statique ; il NE DOIT JAMAIS mettre en cache `/api/**` ni `/media/**`.
- **FR-003**: Lorsqu'une nouvelle version est disponible, l'utilisateur DOIT être invité à recharger.
- **FR-004**: Hors connexion, l'application DOIT afficher la coque et un message « Hors connexion » en FR (et les textes du backoffice existants).

### Key Entities

Aucune entité métier. Le manifeste et les icônes sont des fichiers statiques.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Le contrôle « installable » de Lighthouse réussit sur `/admin/`.
- **SC-002**: Aucune régression des seuils de performance et d'accessibilité déjà fixés par la spec 016 (NFR-01 à NFR-03).
- **SC-003**: 100 % des requêtes `/api/admin/**` et `/media/**` sont absentes du cache du service worker (test automatisé).

## Assumptions

- Les icônes sont générées à partir du logo livré par la SPEC 002 ; les couleurs proviennent de la charte du club.
- Angular service worker (`@angular/service-worker`) est retenu : il fait partie de l'écosystème Angular déjà utilisé, sans nouvelle architecture. Sa justification est reportée dans `plan.md`.
- L'installation sur iOS reste manuelle (aucune invite automatique).
- Le backoffice reste en ligne pour toute action métier ; le mode hors connexion ne sert que la coque.
