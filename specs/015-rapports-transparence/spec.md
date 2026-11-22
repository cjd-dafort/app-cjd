# Feature Specification: Rapports, subventions et transparence

**Feature Branch**: `015-rapports-transparence`

**Created**: 2026-11-01

**Status**: Draft

**Input**: `docs/specs-input/015-rapports-transparence/spec-input.md` (SPEC 015, priorité P2 du module Finances, dépend de SPEC 013, 014, 008, et 006 pour le rattachement à une action).

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px, `BO-Mobile-*`) ET une planche desktop (1440 px, `BO-PC-*`) par écran ; même priorité, acceptées ensemble. Écrans : « BO Rapports » (sélecteur d'exercice, cartes de totaux, tableaux) et section « Transparence » du site. Planches à lire dans l'artifact de maquette avant de coder ; si elles restent illisibles, le signaler et ne rien inventer.

## Contexte

Module Finances : produire les bilans demandés par l'assemblée générale et par les bailleurs, suivre les subventions, et publier si le bureau le souhaite une synthèse chiffrée sur le site. La publication est **toujours volontaire** et **agrégée**.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Suivre une subvention ou un don d'un bailleur (Priority: P2)

Le trésorier crée la subvention « Bailleur X » de 500 000 MRU, y rattache une recette de 250 000 MRU et une dépense de 80 000 MRU ; l'écran affiche reçu 250 000, utilisé 80 000.

**Why this priority**: les bailleurs exigent un suivi par subvention.

**Independent Test**: ce scénario donne exactement les montants annoncés.

**Acceptance Scenarios**:

1. **Given** je crée une subvention (bailleur, intitulé, montant accordé, période, référence de convention, action facultative), **When** je l'enregistre, **Then** elle apparaît dans la liste avec reçu, utilisé et reste.
2. **Given** une opération de la caisse, **When** je la rattache à une subvention ou à une action (SPEC 006), **Then** le rattachement est enregistré ; une opération validée peut être rattachée après coup sans être modifiée sur ses autres champs.
3. **Given** des dépenses rattachées qui dépassent le montant accordé, **When** j'ouvre la subvention, **Then** un avertissement « Dépassement de N MRU » s'affiche.
4. **Given** une convention au format PDF, **When** je la joins, **Then** elle est stockée dans l'espace privé et lisible seulement par l'administrateur et le trésorier.

---

### User Story 2 - Produire le bilan de l'exercice (Priority: P2)

Le trésorier ouvre « Rapports › Bilan d'exercice » et choisit un exercice ; les soldes, les recettes et dépenses par catégorie et le résultat sont calculés.

**Why this priority**: obligation envers l'assemblée générale.

**Independent Test**: sur un jeu d'opérations connu, les totaux correspondent à un calcul fait à la main.

**Acceptance Scenarios**:

1. **Given** un exercice choisi, **When** j'ouvre le bilan, **Then** je vois les soldes d'ouverture et de clôture par compte, les recettes et dépenses par catégorie, le résultat (recettes moins dépenses) et le nombre d'opérations.
2. **Given** des dépenses « À valider » dans l'exercice, **When** j'ouvre le bilan, **Then** elles sont signalées et exclues des totaux.
3. **Given** le bilan affiché, **When** j'exporte, **Then** je télécharge un CSV ; je peux aussi imprimer une version mise en page pour l'assemblée générale. L'export est inscrit au journal d'activité.

---

### User Story 3 - Produire un rapport pour un bailleur (Priority: P2)

Je choisis une subvention et je vois ses opérations rattachées, leurs justificatifs, les totaux par catégorie et le solde de la subvention.

**Why this priority**: demande explicite des bailleurs.

**Independent Test**: sur la subvention de US1, le rapport liste les 2 opérations et le solde de 170 000 MRU.

**Acceptance Scenarios**:

1. **Given** une subvention choisie, **When** j'ouvre son rapport, **Then** je vois les opérations rattachées, les justificatifs référencés et les totaux par catégorie.
2. **Given** le rapport ouvert, **When** j'exporte, **Then** je télécharge un CSV et une version imprimable avec la liste des justificatifs référencés.

---

### User Story 4 - État des cotisations de l'exercice (Priority: P2)

J'ouvre « Rapports › Cotisations » et je vois le nombre de membres à jour, partiels et en retard, le total encaissé et attendu. Avec « Version publique », les noms sont masqués.

**Why this priority**: information demandée par l'assemblée générale.

**Independent Test**: l'état affiche les compteurs ; la version publique ne contient aucun nom.

**Acceptance Scenarios**:

1. **Given** un exercice, **When** j'ouvre l'état des cotisations, **Then** je vois les compteurs, le total encaissé et le total attendu.
2. **Given** « Version publique » choisie, **When** j'affiche l'état, **Then** aucun nom de membre n'apparaît.

---

### User Story 5 - Publier une synthèse sur le site (Priority: P2)

Je publie le bilan ; sur `/fr` et `/ar`, la section « Transparence » apparaît. Je la dépublie, elle disparaît.

**Why this priority**: transparence envers les membres et le public, si le bureau le souhaite.

**Independent Test**: publier, vérifier la section sur le site ; dépublier, vérifier qu'elle disparaît.

**Acceptance Scenarios**:

1. **Given** l'administrateur prépare la synthèse d'un exercice, **When** il la rédige, **Then** elle reprend des chiffres **agrégés** (total des recettes et des dépenses, répartition par grande catégorie en pourcentage, nombre de membres) et un texte d'explication FR et AR modifiable.
2. **Given** une synthèse en préparation, **When** je clique « Aperçu », **Then** j'ouvre la section avec la version de travail, signalée par un bandeau « Aperçu — non publié ».
3. **Given** une synthèse, **When** je clique « Publier », **Then** la section « Transparence » apparaît sur le site dans la minute.
4. **Given** aucune synthèse publiée, **When** un visiteur consulte le site, **Then** la section n'apparaît pas et aucun lien n'y mène.
5. **Given** une synthèse publiée, **When** les opérations de l'exercice changent ensuite, **Then** la synthèse publiée ne change pas tant qu'on ne la republie pas.
6. **Given** une synthèse sans texte AR, **When** un visiteur consulte le site arabe, **Then** la section est masquée.

---

### Edge Cases

- Subvention versée en plusieurs fois : plusieurs recettes rattachées ; le « reçu » est leur somme.
- Opération annulée (SPEC 013, US7) et sa contre-passation se neutralisent dans tous les rapports ; l'originale reste listée avec la mention « Annulée ».
- Exercice en cours : le bilan est provisoire et le dit (« Exercice non clôturé »).
- Montant élevé : séparateur de milliers (« 1 250 000 MRU »), chiffres occidentaux sur les deux langues.
- Le texte d'explication ne doit jamais contenir de nom de donateur ou de membre : un avertissement le rappelle à l'enregistrement.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: L'accès aux rapports et aux subventions DOIT être réservé aux rôles Administrateur et Trésorier ; seul l'administrateur DOIT publier ou dépublier la synthèse publique. Un Éditeur reçoit 403.
- **FR-002**: Le système DOIT gérer des subventions (bailleur, intitulé, montant accordé, période, référence, convention privée, action facultative) et calculer reçu, utilisé et reste à partir des opérations validées rattachées.
- **FR-003**: Le rattachement d'une opération à une subvention ou à une action DOIT pouvoir être ajouté ou changé sans modifier le montant, la date, le compte ni le justificatif d'une opération validée (règle d'immuabilité de la SPEC 013). Il DOIT être tracé.
- **FR-004**: Le système DOIT fournir le bilan d'exercice, le rapport par subvention et l'état des cotisations ; chacun exportable en CSV (UTF-8 avec BOM, séparateur `;`) et imprimable.
- **FR-005**: Les totaux des rapports DOIVENT être calculés uniquement à partir des opérations validées et non annulées.
- **FR-006**: La synthèse publique DOIT suivre le cycle version de travail / version publiée. Son contenu publié est une copie figée (chiffres agrégés et texte FR et AR), indépendante des opérations ultérieures.
- **FR-007**: La synthèse publique NE DOIT contenir aucune donnée nominative (membres, donateurs, bénéficiaires de dépenses) ni aucun justificatif, et NE DOIT PAS exposer le montant d'une opération individuelle.
- **FR-008**: L'API publique DOIT exposer la synthèse publiée par `GET /api/public/transparence?lang=` (cache de 60 secondes) ; elle renvoie 404 lorsqu'aucune synthèse n'est publiée.
- **FR-009**: Chaque création, modification et rattachement de subvention, chaque export, chaque publication et dépublication DOIT être inscrit au journal d'activité.

### Key Entities

- **Subvention**: bailleur, intitulé, montant accordé (entier MRU), début, fin, référence de convention, convention (fichier privé), action facultative, statut (`EN_COURS`, `CLOTUREE`).
- **Rattachement d'opération**: opération, subvention facultative, action facultative, modifié par, date.
- **Synthèse publique**: exercice, chiffres agrégés figés, texte FR et AR, version de travail, version publiée, statut.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Le bilan d'un exercice de 500 opérations se génère en moins de 3 secondes, et ses totaux égalent la somme des opérations validées (contrôle automatisé).
- **SC-002**: Un administrateur publie la synthèse au téléphone en moins de 3 minutes une fois le texte rédigé.
- **SC-003**: Aucune réponse de `/api/public/**` ni aucune page publique ne contient de nom de membre, de donateur ou de justificatif (test automatisé sur le HTML rendu et le JSON).
- **SC-004**: Sans synthèse publiée, le site ne contient ni section « Transparence » ni entrée dans le `sitemap.xml` (test automatisé).

## Assumptions

- **Format (hypothèse)** : CSV et impression suffisent en V1 ; pas de PDF généré par le serveur, donc aucune nouvelle bibliothèque PDF. Si le bureau en demande un, il fera l'objet d'une dépendance justifiée.
- **Modèle des bailleurs (hypothèse)** : pas de modèle imposé ; rapport générique.
- **Clôture (hypothèse)** : pas de verrouillage de l'exercice en V1 ; le bilan reste recalculable.
- **Chiffres (hypothèse)** : occidentaux sur `/ar`, comme dans le reste du site.

## Dependencies

- SPEC 013 (opérations, justificatifs), SPEC 014 (état des cotisations), SPEC 006 (actions), SPEC 008 (section du site).
