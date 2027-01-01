# Feature Specification: Actualités

**Feature Branch**: `010-actualites`

**Created**: 2026-11-01

**Status**: Draft

**Input**: `docs/specs-input/010-actualites/spec-input.md` (SPEC 010, priorité P2, dépend de SPEC 001, 003, 008).

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px, `BO-Mobile-*`) ET une planche desktop (1440 px, `BO-PC-*`) par écran ; même priorité, acceptées ensemble. Planches à lire dans l'artifact de maquette avant de coder : écrans « Actualités » du backoffice et section « Actualités » du site. Si elles restent illisibles, le signaler et ne rien inventer.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Rédiger et publier une actualité (Priority: P1)

Un éditeur rédige une actualité avec image, date, titre, résumé et texte en FR et en AR, puis la publie. Elle apparaît sur le site et a sa propre page partageable.

**Why this priority**: c'est le besoin central de la SPEC ; sans publication, le site reste figé.

**Independent Test**: créer « Les cours de vacances ont démarré » et la publier ; elle apparaît sur le site et a une page `/fr/actualites/<slug>`.

**Acceptance Scenarios**:

1. **Given** une actualité complète en FR et en AR, **When** je la publie, **Then** elle apparaît en tête de la section « Actualités » du site et a une page `/fr/actualites/<slug>`.
2. **Given** un texte avec gras, italique, liste ou lien, **When** je l'affiche sur le site, **Then** seule cette mise en forme apparaît ; aucun HTML libre n'est accepté.

---

### User Story 2 - Programmer une publication (Priority: P2)

Un éditeur choisit « Programmé » avec une date et une heure ; l'actualité se publie seule à ce moment.

**Why this priority**: utile pour anticiper les événements du club, mais le site fonctionne sans.

**Independent Test**: programmer une actualité pour dans deux minutes ; elle est publiée sans intervention.

**Acceptance Scenarios**:

1. **Given** une actualité au statut « Programmé », **When** l'heure programmée arrive, **Then** elle passe à « Publié » à la minute près.
2. **Given** une date programmée dans le passé, **When** j'enregistre, **Then** l'enregistrement est refusé.

---

### User Story 3 - Partager sur WhatsApp et Facebook (Priority: P1)

Un éditeur voit dans le backoffice l'aperçu de partage tel qu'il apparaîtra sur WhatsApp et Facebook. Un visiteur qui partage la page obtient le même aperçu.

**Why this priority**: le partage est l'usage principal du site pour toucher les jeunes du quartier.

**Independent Test**: partager une actualité avec image ; l'aperçu affiche l'image, le titre et le résumé.

**Acceptance Scenarios**:

1. **Given** une actualité avec image, **When** j'ouvre l'aperçu de partage, **Then** je vois l'image, le titre et le résumé tels qu'ils apparaîtront dans WhatsApp et Facebook.
2. **Given** une page d'actualité publiée, **When** un visiteur la partage, **Then** l'aperçu correspond à celui du backoffice.

---

### Edge Cases

- Aucune actualité publiée : la section est masquée sur le site.
- Slug : généré depuis le titre FR, unique, figé après la première publication ; le slug AR est le même.
- Actualité dépubliée : sa page renvoie 404 (choix par défaut, voir Assumptions).
- Date programmée dans le passé : refusée.
- Chargement d'une actualité en échec : l'erreur s'affiche avec « Réessayer » ; le formulaire et ses boutons ne s'affichent qu'une fois l'actualité chargée, pour qu'un enregistrement ne crée jamais une deuxième actualité.
- Titre trop long (plus de 100 caractères) ou résumé trop long (plus de 200 caractères) : refusé avec un message clair.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Une actualité DOIT avoir : image de couverture (facultative pour un brouillon ; obligatoire pour publier ou programmer depuis la [SPEC 010.2](../010.2-editer-actualite-pc/spec.md), FR-001), date affichée, titre FR et AR (100 caractères au plus), résumé FR et AR (200 caractères au plus), texte FR et AR (texte enrichi limité), statut `BROUILLON`, `PROGRAMME` ou `PUBLIE`, auteur.
- **FR-002**: Le site DOIT afficher les 3 dernières actualités publiées sur la page d'accueil, et une page par actualité.
- **FR-003**: Le système DOIT publier les actualités programmées à la minute près.
- **FR-004**: Le texte enrichi DOIT être stocké dans un format structuré (Markdown restreint : gras, italique, listes, liens `https`) et nettoyé à l'affichage.
- **FR-005**: Chaque page d'actualité DOIT avoir ses balises Open Graph (titre, résumé, image 1200 × 630).
- **FR-006**: Une actualité publiée sans traduction AR complète DOIT être signalée au tableau de bord (SPEC 011) et masquée sur le site arabe.

### Key Entities

- **Actualité**: titre, résumé, texte, image, date affichée, slug, statut, date de publication, date programmée, auteur. Les champs FR et AR sont des paires.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un éditeur publie une actualité depuis son téléphone en moins de 5 minutes.
- **SC-002**: L'aperçu WhatsApp affiche l'image et le titre pour 100 % des actualités publiées avec image.
- **SC-003**: Une actualité programmée est publiée dans la minute qui suit l'heure programmée (test automatisé).

## Assumptions

- Une actualité dépubliée renvoie 404 : c'est le choix par défaut (le point ouvert « 410 ou redirection » du brouillon est tranché ainsi, à confirmer par le bureau).
- La publication programmée est déclenchée par une tâche planifiée qui s'exécute chaque minute.
- Le rendu Markdown est fait par l'API avec une liste blanche de balises ; le site (SSR) affiche le HTML nettoyé.
- Modifier une actualité publiée crée une version de travail : le site ne change qu'au clic sur « Publier » (constitution VI). Toute opération est tracée (qui, quoi, quand).
- Seule une actualité en brouillon peut être supprimée ; une actualité publiée se dépublie d'abord.
- La date programmée doit être postérieure à la minute courante.
- L'affichage du signalement « AR incomplet » au tableau de bord est réalisé par SPEC 011 ; SPEC 010 expose l'information.
- L'image Open Graph 1200 × 630 est produite à partir de l'image de couverture par le module médias (SPEC 003).
- Les textes d'interface du backoffice et du site sont en FR et AR (dictionnaires de traduction).

## Dependencies

- SPEC 011 (affichage du signalement FR-006 au tableau de bord).
- SPEC 001 (rôles et connexion des éditeurs), SPEC 003 (images et variantes), SPEC 008 (section « Actualités » du site).
