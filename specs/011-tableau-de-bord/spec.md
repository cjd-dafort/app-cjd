# Feature Specification: Tableau de bord et journal d'activité

**Feature Branch**: `011-tableau-de-bord`

**Created**: 2026-11-01

**Status**: Clarifiée (2026-12-11)

**Input**: `docs/specs-input/011-tableau-de-bord/spec-input.md` (SPEC 011, priorité P2, dépend de SPEC 001 à 010).

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px, `BO-Mobile-*`) ET une planche desktop (1440 px, `BO-PC-*`) par écran ; même priorité, acceptées ensemble. Mobile : barre d'onglets Accueil / Actions / Actualités / Messages / Plus (maquette `BoTabbar`). Desktop : menu latéral (maquette `BoSidebar`). Planches à lire dans l'artifact de maquette avant de coder ; si elles restent illisibles, le signaler et ne rien inventer.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Voir ce qui demande mon attention (Priority: P1)

En ouvrant le backoffice, je vois la liste « À faire » : chaque élément a un lien direct vers ce qu'il faut traiter. La liste est filtrée selon mon rôle.

**Why this priority**: sans cette liste, les oublis (messages non lus, traductions manquantes, dépenses à valider) s'accumulent.

**Independent Test**: avec 3 messages nouveaux et 1 traduction manquante, le tableau de bord affiche « 4 choses demandent votre attention ».

**Acceptance Scenarios**:

1. **Given** 3 messages nouveaux et une actualité publiée sans traduction AR complète, **When** j'ouvre le tableau de bord, **Then** la liste « À faire » affiche ces 4 éléments, chacun avec un lien direct.
2. **Given** un Éditeur connecté, **When** j'ouvre le tableau de bord, **Then** je ne vois ni les paramètres réservés à l'administrateur ni les éléments financiers.
3. **Given** un Trésorier connecté, **When** j'ouvre le tableau de bord, **Then** je ne vois que les éléments de finance (SPEC 013 à 015).
4. **Given** rien à faire, **When** j'ouvre le tableau de bord, **Then** le message « Tout est à jour » s'affiche.

---

### User Story 2 - Suivre l'activité de l'équipe (Priority: P2)

J'ouvre le tableau de bord et je vois les 10 dernières activités de l'équipe, par exemple « Dialla a publié « Soutien aux candidats au baccalauréat » · il y a 2 h ».

**Why this priority**: utile pour la coordination du bureau, sans bloquer le travail quotidien.

**Independent Test**: publier une actualité ; elle apparaît en tête du fil d'activité avec le nom de son auteur et une date relative.

**Acceptance Scenarios**:

1. **Given** dix activités récentes, **When** j'ouvre le tableau de bord, **Then** je vois les 10 plus récentes, de la plus récente à la plus ancienne.

---

### User Story 3 - Raccourcis de création (Priority: P2)

Depuis le tableau de bord, je touche « Nouvelle action » ou « Actualité » et le formulaire de création s'ouvre.

**Why this priority**: gain de temps pour les tâches les plus fréquentes.

**Independent Test**: toucher « Actualité » ouvre le formulaire de création d'une actualité vide.

**Acceptance Scenarios**:

1. **Given** le tableau de bord ouvert, **When** je touche « Nouvelle action », **Then** le formulaire de création d'une action s'ouvre.

---

### Edge Cases

- Un élément « À faire » disparaît dès que sa cause est traitée (message lu, traduction complétée, dépense validée).
- Dates relatives : au-delà de 7 jours, la date complète est affichée.
- Journal sans activité : message « Aucune activité récente ».
- Un élément financier dont le module n'est pas encore livré n'apparaît pas (aucun compteur fictif).

## Clarifications

### Session 2026-12-11

Réponses prises d'après la maquette, la constitution et le code des specs livrées (déroulé autonome, CLAUDE.md).

- Q : Quels contenus comptent pour « traduction AR incomplète » et « brouillons » ? → R : traduction : actions et actualités en ligne, et « Qui sommes-nous » (Éditeur et administrateur). Brouillons : actions et actualités jamais publiées ou modifiées sans publication ; l'accroche et le constat modifiés sans publication (administrateur seul). Une actualité programmée n'est pas un brouillon.
- Q : « Cotisations en retard » couvre quels statuts ? → R : les membres au statut « En retard » (`LATE`) de l'exercice courant, comme le filtre de l'écran des cotisations ; « Partiel » n'y entre pas (hypothèse).
- Q : « Dépenses rejetées à corriger » ? → R : toutes les opérations de caisse au statut « Rejetée » (le trésorier les corrige ou les annule).
- Q : Rôle et fil d'activité ? → R : même filtrage que la liste « À faire » (FR-006), car le journal financier contient des montants et des noms de membres.
- Q : Forme d'une ligne du fil ? → R : le libellé enregistré par le module (« Action « … » : publiée »), précédé du prénom de l'auteur ; pas de reformulation qui inventerait un verbe.
- Q : Écran du journal complet ? → R : écran administrateur « Journal d'activité » (Réglages), sans planche dans la maquette : construit avec les composants existants, mobile et desktop, à valider (`[À CONFIRMER]`). *Écran remplacé par la SPEC 011.1, d'après les planches BO-Mobile-Journal et BO-PC-Journal.*
- Q : Champ « Rechercher » de la planche PC ? → R : hors périmètre (aucune exigence de la SPEC 011) ; non livré.
- Q : Langue ? → R : le backoffice est en français seulement (spec technique) ; pas de dictionnaire AR côté admin.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le tableau de bord DOIT calculer la liste « À faire » à partir de l'état réel des données, filtrée selon le rôle de l'utilisateur.
- **FR-002**: Le tableau de bord de bureau DOIT afficher en plus les actions de l'année en cours (statut, langues, date de modification) et les messages récents.
- **FR-003**: Le journal d'activité DOIT conserver les activités pendant 24 mois et être consultable par l'administrateur (filtres par période et par auteur). Les activités financières (caisse, membres, cotisations : opérations, validations, exports) ne sont pas purgées à 24 mois mais à 10 ans (hypothèse, repère `[À CONFIRMER]` par le bureau).
- **FR-004**: Les dates relatives DOIVENT être en français : « il y a 2 h », « hier à 18:40 », « lundi », puis la date complète au-delà de 7 jours.
- **FR-005**: Le tableau de bord DOIT être servi par une seule requête API agrégée.
- **FR-006**: Le fil d'activité DOIT être filtré par rôle comme la liste « À faire » : l'Éditeur ne voit que l'activité éditoriale, le Trésorier que l'activité financière, l'administrateur tout. Les connexions n'y figurent pas.
- **FR-007**: Chaque élément « À faire » DOIT indiquer un nombre et un détail ; son lien mène à l'élément lui-même s'il est seul, sinon à la liste filtrée quand l'écran le permet.

### Key Entities

- **Élément à faire** (`TodoItem`, calculé, jamais stocké) : type (`NEW_MESSAGES`, `MISSING_ARABIC`, `DRAFTS`, `SETTINGS_TO_COMPLETE`, `FIGURES_TO_CONFIRM`, `EXPENSES_TO_VALIDATE`, `REJECTED_EXPENSES`, `LATE_DUES`), nombre, détail, lien de traitement, rôle concerné.
- **Entrée du journal** (`audit_log`, existante depuis la SPEC 001) : auteur, action, type et identifiant de l'objet, libellé, date.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Le tableau de bord se charge en moins de 1 seconde sur mobile.
- **SC-002**: 100 % des éléments « À faire » mènent à l'écran où ils se traitent.
- **SC-003**: Un Éditeur ne voit aucun élément réservé à l'administrateur ou aux finances (test automatisé).

## Assumptions

- L'activité est inscrite au journal par les autres specs (chaque création, publication ou validation écrit une entrée).
- Les compteurs financiers (dépenses à valider, cotisations en retard) viennent des modules de finance par leurs interfaces publiques ; ils n'existent qu'une fois les specs 013 et 014 livrées.
- Le filtrage par rôle est appliqué côté API ; l'interface ne fait que masquer.

## Dependencies

- SPEC 001 à SPEC 010 (sources des éléments « À faire » et des activités) ; SPEC 013 et 014 pour les compteurs financiers.
