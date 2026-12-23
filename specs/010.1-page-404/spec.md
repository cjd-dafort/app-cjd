# Feature Specification: Page introuvable (404)

**Feature Branch**: `010.1-page-404`

**Created**: 2026-12-24

**Status**: Implemented

**Input**: User description: "docs/specs-input/010.1-page-404/spec-input.md (SPEC 010.1 — Page introuvable, enfant de la
010, priorité P2, dépend de la SPEC 010)"

**Spec parente** : SPEC 010 — Actualités (`specs/010-actualites/`), cas limite « actualité dépubliée ». La SPEC 008 a livré
une page « introuvable » provisoire (titre et deux liens d'accueil, code 404) ; la présente spec la remplace par la page
des planches.

## Maquettes de référence *(mandatory for UI features)*

Mobile et desktop, même priorité, acceptés ensemble ; aucun défilement horizontal de 360 à 1920 px.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Page introuvable | `Site-404` | `Site-404-Desktop` |

## Clarifications

### Session 2026-12-24

Réponses prises sans question (autonomie, CLAUDE.md), à partir de la spec, des planches et du code existant.

- Q: Sur une adresse arabe, que montre la page ? → A: le miroir de la planche : titre, texte et boutons en arabe, de droite
  à gauche, avec une ligne en français.
- Q: Quelle langue pour une adresse sans langue connue (`/de`, `/xyz`) ? → A: le français, repli du site.
- Q: Où mène « Voir les actualités », le site n'ayant pas de page de liste ? → A: la section « Actualités » de la page
  d'accueil, dans la langue de la page.
- Q: La page garde-t-elle le menu, le sélecteur de langue et le pied de page du site ? → A: non ; comme sur les planches,
  un en-tête réduit (logo, nom, devise bilingue) qui ramène à l'accueil.
- Q: La page est-elle indexable ? → A: non : code 404 et `noindex`, sans balises de partage ni adresse canonique.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ne pas laisser le visiteur sans issue (Priority: P2)

Un visiteur ouvre une actualité retirée ou un lien incomplet : il comprend que la page n'existe plus et repart vers les
actualités ou l'accueil.

**Why this priority**: les liens d'actualités sont partagés (WhatsApp) et survivent à la dépublication.

**Independent Test**: ouvrir une adresse inexistante en FR puis en AR, en mobile et en desktop.

**Acceptance Scenarios**:

1. **Given** une actualité dépubliée ou un lien incomplet en `/fr`, **When** je l'ouvre, **Then** je vois « Cette page
   n'existe plus » en français avec une ligne en arabe, et les boutons « Voir les actualités » et « Page d'accueil ».
2. **Given** la même situation en `/ar`, **When** je l'ouvre, **Then** la page est en arabe, de droite à gauche, avec une
   ligne en français, et ses boutons mènent aux pages arabes.
3. **Given** la page introuvable, **When** un navigateur ou un robot la demande, **Then** la réponse porte le code HTTP 404
   et demande de ne pas être indexée.
4. **Given** la page introuvable, **When** je choisis un bouton, **Then** j'arrive sur la section des actualités ou sur
   l'accueil de ma langue.

### Edge Cases

- Adresse sans langue connue (`/de`) : page en français.
- Actualité sans version arabe ouverte en `/ar` (SPEC 010) : page introuvable en arabe.
- Synthèse de transparence non publiée (SPEC 015) : même page, même code.
- Aucune actualité en ligne : la section est masquée ; « Voir les actualités » mène au haut de l'accueil.
- Paramètres publics injoignables ou sans logo : l'en-tête montre le nom seul, la page s'affiche.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** : La page DOIT répondre avec le code HTTP 404 (point ouvert n° 13) et suivre la langue de l'URL demandée.
- **FR-002** : La page DOIT montrer « 404 », le titre et l'explication dans la langue de l'URL, puis la phrase courte dans
  l'autre langue, marquée comme telle (langue et sens d'écriture).
- **FR-003** : La page DOIT offrir « Voir les actualités » et « Page d'accueil », dans la langue de l'URL, zones tactiles
  d'au moins 44 px.
- **FR-004** : La page DOIT avoir l'en-tête réduit des planches, menant à l'accueil.
- **FR-005** : La page NE DOIT PAS être indexée ni proposer d'aperçu de partage ; son titre d'onglet dit qu'elle n'existe
  plus, dans la langue de l'URL.
- **FR-006** : Toute page introuvable du site public (adresse inconnue, actualité non en ligne, synthèse absente) DOIT être
  cette même page.

## Success Criteria *(mandatory)*

- **SC-001** : 100 % des adresses inexistantes du site répondent 404.
- **SC-002** : un visiteur repart vers les actualités ou l'accueil en un seul choix.
- **SC-003** : aucun défaut d'accessibilité automatique grave, en FR et en AR, en mobile et en desktop.
- **SC-004** : aucun défilement horizontal à 360, 390, 1024, 1440 et 1920 px.

## Assumptions

- Les adresses `/admin`, `/api` et `/media` ne relèvent pas de cette page (elles ne sont pas servies par le site).
- Les planches ne donnent que le français et une phrase arabe : les autres textes arabes (titre, seconde phrase, boutons)
  sont traduits dans le style du dictionnaire existant `[À CONFIRMER]` (relecture par un arabophone).
