# Feature Specification: Page « Site en maintenance »

**Feature Branch**: `008.2-maintenance` · **Created**: 2026-12-24 · **Status**: En cours

**Input**: `docs/specs-input/008.2-maintenance/spec-input.md` · **Specs parentes** : SPEC 008 (FR-014, API indisponible),
SPEC 012 (FR-026, page servie par le proxy) · **Priorité** P2

## Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Site en maintenance (FR + AR sur la même page) | `Site-Maintenance` | `Site-Maintenance-Desktop` |

## Clarifications

### Session 2026-12-24 (réponses par défaut, hypothèses)

- Q: La page de la SPEC 012 et celle du site (SPEC 008) restent-elles deux pages différentes ? → A: Non. Le proxy sert la
  page statique aussi quand le site répond lui-même 503 (API indisponible sans mémoire) ; le composant du site, présent
  dans le rendu serveur seul (sans proxy), suit la même planche.
- Q: D'où vient le numéro WhatsApp d'une page statique ? → A: Des paramètres publics (téléphone principal), lus à la
  construction de la page à l'adresse `CJD_SETTINGS_URL`. Adresse absente, injoignable ou numéro invalide : le repère
  `[À CONFIRMER]` remplace le bouton, la construction n'échoue pas. La construction des images de production ne fournit
  pas encore cette adresse (voir « Points ouverts »).
- Q: Le bouton « Réessayer » de la SPEC 012 reste-t-il ? → A: Non, les planches n'en ont pas.

## User Scenarios & Testing

### User Story 1 - Garder un contact quand le site est indisponible (Priority: P2)

**Independent Test** : arrêter l'API (site sans mémoire) ou le site, ouvrir `/fr`.

**Acceptance Scenarios**:

1. **Given** l'API indisponible et aucune page en cache, **When** un visiteur ouvre le site, **Then** il voit « Le site
   revient dans quelques minutes » en FR et en AR, avec le bouton WhatsApp du club.
2. **Given** le numéro du club inconnu à la construction, **When** la page s'affiche, **Then** `[À CONFIRMER]` remplace le
   bouton et aucun lien WhatsApp n'est proposé.

### Edge Cases

- Site arrêté ou en bascule de version (SPEC 012) : même page.
- La page ne dépend d'aucun autre fichier : logo et styles sont intégrés.

## Requirements

### Functional Requirements

- **FR-001** : La page DOIT être statique (servie par le reverse proxy, sans API) et répondre `503` avec `Retry-After`
  (30 s) et `Cache-Control: no-store`, y compris quand le 503 vient du site.
- **FR-002** : Elle DOIT suivre les planches : en-tête bleu nuit (logo, « C.J.D. », signature FR et AR), pictogramme
  d'alerte, titre et texte en français puis en arabe (`lang`, `dir`), un bouton WhatsApp bilingue ; lisible de 360 à
  1920 px sans défilement horizontal, accessibilité ≥ 95.
- **FR-003** : Le bouton DOIT ouvrir `https://wa.me/222` suivi des 8 chiffres du téléphone principal ; aucun numéro
  n'est écrit dans le dépôt.
- **FR-004** : Les textes DOIVENT venir des dictionnaires `fr.json` / `ar.json` du site.

## Success Criteria

- **SC-001** : Dans tous les cas d'indisponibilité ci-dessus, le visiteur voit le message dans les deux langues.
- **SC-002** : LCP < 2,5 s et accessibilité ≥ 95 sur mobile et desktop.

## Points ouverts

- **Numéro WhatsApp en production** `[À CONFIRMER]` : l'image du proxy est construite sans `CJD_SETTINGS_URL`, donc la
  page statique servie en ligne affiche `[À CONFIRMER]` à la place du bouton. Pour l'activer, il faut déclarer cet
  argument dans `web/Dockerfile` et le passer depuis `.github/workflows/release.yml` : changement de la chaîne de mise en
  production, non approuvé à ce jour. Le scénario 1 (bouton WhatsApp) n'est donc pas rempli en ligne.
- **Régression possible tant que T004 n'est pas faite** : quand seule l'API est indisponible, la page du site (SPEC 008)
  proposait le bouton WhatsApp si le serveur avait le numéro en mémoire. Caddy la remplace désormais par la page
  statique, sans numéro : la page en ligne peut donc perdre un bouton qu'elle avait auparavant.

- **Sans le proxy** (développement, serveur de rendu seul) : après l'hydratation, le navigateur remplace le composant de
  maintenance par la page d'accueil vide, car l'état « API indisponible » n'existe que côté serveur (comportement hérité
  de la SPEC 008, non modifié). Derrière Caddy, la page statique sans script n'est pas concernée.

## Assumptions

- Texte arabe repris de la planche, à faire relire par le bureau `[À CONFIRMER]`.
- Écarts à la planche : polices système (la page n'a aucune ressource externe, et la politique de sécurité interdit les
  polices intégrées) ; bouton en vert `success` `#067647` (le `#1F8F4E` de la planche n'atteint pas 4,5:1 avec du blanc).
