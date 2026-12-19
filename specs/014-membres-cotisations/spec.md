# Feature Specification: Membres et cotisations

**Feature Branch**: `014-membres-cotisations`

**Created**: 2026-11-01

**Status**: Draft

**Input**: `docs/specs-input/014-membres-cotisations/spec-input.md` (SPEC 014, priorité P1 du module Finances, dépend de SPEC 001 et 013).

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px, `BO-Mobile-*`) ET une planche desktop (1440 px, `BO-PC-*`) par écran ; même priorité, acceptées ensemble. Écran « BO Cotisations » : bandeau des compteurs, filtres en pastilles, liste en cartes sur mobile, tableau sur PC. Planches à lire dans l'artifact de maquette avant de coder ; si elles restent illisibles, le signaler et ne rien inventer.

## Contexte

Le trésorier tient le registre des membres du club et suit le paiement de leur cotisation. **Les membres ne se connectent pas** : il n'y a pas d'espace membre. Ce registre est un outil interne du bureau. Les cartes de membre sont traitées à part, en SPEC 021.

## Clarifications

### Session 2026-12-06

Réponses retenues d'après la spec, la constitution et les règles de la caisse (SPEC 013) ; hypothèses à faire valider par le bureau.

- Q: Quel statut a un membre qui n'a rien payé avant la date limite ? → A: « À payer » ; il ne devient « En retard » qu'après la date limite.
- Q: Une cotisation peut-elle être réglée en plusieurs paiements ? → A: Oui ; le payé est la somme des paiements non annulés de l'exercice.
- Q: Que devient l'excédent d'un paiement supérieur au montant dû ? → A: Sur acceptation de l'avertissement, l'excédent devient un paiement de l'exercice suivant (deux recettes en caisse) ; sinon le paiement est enregistré tel quel et le statut est « À jour ».
- Q: Comment supprimer les données d'un membre qui a des paiements, quand il le demande ? → A: Par anonymisation : nom remplacé par « Membre anonymisé », téléphone, e-mail et notes effacés ; les paiements et recettes de caisse restent intacts (traçabilité comptable).
- Q: Qui peut annuler un paiement ou anonymiser un membre ? → A: L'Administrateur seul, comme l'annulation d'une opération de caisse (SPEC 013) ; le Trésorier voit l'action désactivée avec l'explication.
- Q: Que devient un excédent reporté si le barème de l'exercice suivant n'est pas fixé ? → A: Le report est accepté ; le statut de cet exercice reste « montant à confirmer » jusqu'à ce que le barème soit fixé.
- Q: La maquette « BO · Cotisations » montre une cotisation mensuelle (grille de 12 mois) et des catégories de membres ; laquelle suivre ? → A: **La maquette fait foi** (décision de l'utilisateur, 2026-12-06, qui remplace le choix annuel pris plus tôt le même jour) : barème mensuel par exercice, grille de septembre à août (Payé, Partiel, Dû, À venir, Exempté), catégorie facultative du membre (Étudiant, Membre actif, Bureau, Sympathisant), reste dû à ce jour. Les paiements restent libres ; ils sont imputés mois par mois à partir de septembre.
- Q: Qui peut saisir une cotisation particulière (réduction, exonération) ? → A: Administrateur et Trésorier, motif obligatoire, inscrit au journal d'activité ; seul l'administrateur fixe le barème.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tenir le registre des membres (Priority: P1)

Le trésorier ajoute un membre (nom, téléphone, e-mail facultatif, date d'adhésion) ; il apparaît dans la liste des membres actifs.

**Why this priority**: le registre est la base des cotisations et de la future carte de membre.

**Independent Test**: ajouter « Aminetou » avec son téléphone ; elle apparaît dans la liste des membres actifs.

**Acceptance Scenarios**:

1. **Given** un nouveau membre, **When** je l'enregistre, **Then** il apparaît dans la liste avec le statut « Actif ».
2. **Given** un téléphone ou un e-mail déjà utilisé par un autre membre, **When** j'enregistre, **Then** un avertissement propose d'ouvrir la fiche existante.
3. **Given** la liste des membres, **When** je tape un nom ou un téléphone, **Then** la liste se filtre sans recharger la page.
4. **Given** un membre marqué « Ancien », **When** j'ouvre les cotisations à venir, **Then** il n'y figure plus ; il reste dans l'historique.
5. **Given** un membre qui a des paiements, **When** je tente de le supprimer, **Then** c'est refusé : je dois le passer en « Ancien ».

---

### User Story 2 - Fixer le barème de cotisation (Priority: P1)

L'administrateur fixe pour un exercice le montant de la cotisation ; il s'applique à tous les membres actifs de l'exercice.

**Why this priority**: sans barème, aucun statut de paiement ne peut être calculé.

**Independent Test**: fixer le barème de l'exercice ; chaque membre actif a un montant dû.

**Acceptance Scenarios**:

1. **Given** un montant fixé pour l'exercice, **When** j'ouvre les cotisations, **Then** chaque membre actif affiche ce montant dû.
2. **Given** aucun montant fixé pour l'exercice, **When** j'ouvre les cotisations, **Then** l'écran affiche le repère `[MONTANT DE LA COTISATION À CONFIRMER]` et aucun statut « en retard » n'est calculé.
3. **Given** une cotisation particulière (réduction, exonération), **When** je la saisis avec un motif, **Then** elle remplace le barème pour ce membre.

---

### User Story 3 - Enregistrer le paiement d'une cotisation (Priority: P1)

Le trésorier enregistre le paiement d'un membre ; son statut passe à « À jour » et le solde du compte choisi augmente.

**Why this priority**: c'est l'action la plus fréquente du module.

**Independent Test**: enregistrer un paiement complet ; le statut passe à « À jour » et la caisse reçoit une recette « cotisation ».

**Acceptance Scenarios**:

1. **Given** un paiement (membre, exercice, montant, date, compte), **When** j'enregistre, **Then** une recette « cotisation » est créée dans la caisse (SPEC 013) et rattachée au membre.
2. **Given** un paiement inférieur au montant dû, **When** j'enregistre, **Then** le statut est « Partiel » et le reste à payer est affiché.
3. **Given** un paiement supérieur au montant dû, **When** j'enregistre, **Then** un avertissement propose de lier l'excédent à l'exercice suivant ; si j'accepte, l'excédent devient un paiement de l'exercice suivant, sinon le paiement est enregistré tel quel.
4. **Given** un paiement enregistré, **When** je l'annule, **Then** la contre-passation est créée dans la caisse (SPEC 013, US7) et le statut est recalculé.

---

### User Story 4 - Suivre qui est à jour et relancer (Priority: P1)

Avec 10 membres actifs dont 3 sans paiement, l'écran affiche « 7 à jour · 3 en retard ».

**Why this priority**: c'est l'outil de relance du bureau.

**Independent Test**: sur ce jeu de données, les compteurs affichés sont exacts.

**Acceptance Scenarios**:

1. **Given** l'écran Cotisations ouvert, **When** je le consulte, **Then** je vois pour l'exercice courant le nombre de membres à jour, partiels et en retard, le total encaissé et le total attendu, avec une liste filtrable.
2. **Given** un membre en retard, **When** je touche « Relancer », **Then** WhatsApp s'ouvre vers son numéro avec un message prérempli en français, sans envoi automatique.
3. **Given** la liste filtrée, **When** j'exporte, **Then** je télécharge un CSV (membre, statut, montant dû, payé, reste) et l'export est inscrit au journal d'activité.

---

### User Story 5 - Consulter l'historique d'un membre (Priority: P2)

J'ouvre la fiche d'un membre et je vois ses paiements par exercice, avec un lien vers l'opération de caisse correspondante.

**Why this priority**: utile pour répondre à une question, sans bloquer le travail courant.

**Independent Test**: ouvrir la fiche d'un membre ayant payé deux exercices ; deux blocs apparaissent avec leurs liens.

**Acceptance Scenarios**:

1. **Given** un membre avec des paiements, **When** j'ouvre sa fiche, **Then** ses paiements sont listés par exercice, chacun avec son lien vers la caisse.

---

### Edge Cases

- Membre qui rejoint en cours d'exercice : cotisation due en totalité (hypothèse, voir Assumptions).
- Téléphone saisi avec espaces, tirets ou indicatif : normalisé à 8 chiffres, comme dans la SPEC 002 ; pour un numéro étranger, saisie libre avec indicatif.
- Nom avec accents ou écriture arabe : accepté ; la recherche ignore la casse et les accents.
- Membre ajouté par erreur : suppression possible tant qu'il n'a aucun paiement.
- Membre qui demande l'effacement de ses données alors qu'il a des paiements : anonymisé, pas supprimé ; les montants restent en caisse.
- Plusieurs paiements partiels sur le même exercice : additionnés ; le statut passe à « À jour » quand le total atteint le dû.
- Changement de barème après des paiements : les paiements déjà enregistrés ne changent pas ; seul le reste à payer est recalculé.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT gérer un registre de membres : nom, téléphone, e-mail (facultatif), date d'adhésion, statut (« Actif », « Ancien »), notes internes (facultatives).
- **FR-002**: L'accès au registre et aux cotisations DOIT être réservé aux rôles Administrateur et Trésorier ; seul l'administrateur DOIT fixer le barème, annuler un paiement (comme toute annulation en caisse, SPEC 013) et anonymiser un membre. Un Éditeur reçoit 403.
- **FR-003**: Le système DOIT gérer une cotisation mensuelle par membre et par exercice, avec une mensualité par défaut (barème de l'exercice) et une mensualité particulière motivée possible (0 = exempté), saisie par l'Administrateur ou le Trésorier.
- **FR-004**: Tout paiement de cotisation DOIT créer une recette dans la caisse (SPEC 013). Il NE DOIT PAS exister de paiement de cotisation sans opération de caisse.
- **FR-005**: Le système DOIT calculer, pour chaque membre et chaque exercice, l'état de chacun des 12 mois (septembre → août) et un statut. Le payé (somme des paiements non annulés de l'exercice) est imputé mois par mois à partir de septembre : un mois est « Payé », « Partiel », « Dû » (échu et non soldé) ou « À venir » ; « Exempté » si la mensualité est 0. Un mois est échu un délai de grâce après son 1er jour (hypothèse : 30 jours, réglable de 0 à 30 jours dans le barème, à confirmer par le bureau). Statut : « À jour » (rien de dû à ce jour), « Partiel » (reste dû et premier mois dû en partie payé), « En retard » (reste dû sinon), « Exempté », « Montant à confirmer » (sans barème).
- **FR-006**: La relance DOIT passer par un lien WhatsApp prérempli. Le système NE DOIT PAS envoyer de message automatiquement.
- **FR-007**: Les données des membres sont des données personnelles : elles DOIVENT être limitées au strict nécessaire, ne JAMAIS apparaître sur le site public ni dans les journaux applicatifs, et pouvoir être exportées ou effacées sur demande d'un membre. Un membre sans paiement est supprimé ; un membre avec paiements est anonymisé (nom remplacé par « Membre anonymisé », téléphone, e-mail et notes effacés), ses paiements et recettes de caisse restant intacts. Durée de conservation d'un ancien membre : hypothèse de 3 ans après son départ, à confirmer par le bureau.
- **FR-008**: Chaque ajout, modification, paiement, annulation et export DOIT être inscrit au journal d'activité.
- **FR-009**: Chaque écran (registre, fiche d'un membre, barème, Cotisations) DOIT exister en format mobile (390 px) ET ordinateur (1440 px), livrés et testés ensemble, sans défilement horizontal de 360 à 1920 px.
- **FR-010**: Un membre NE DOIT PAS pouvoir être supprimé s'il a au moins un paiement ; il passe alors au statut « Ancien ».

### Key Entities

- **Membre**: nom, téléphone, e-mail (facultatif), date d'adhésion, statut, notes, créé par, date.
- **Barème de cotisation**: exercice, montant (entier MRU), date limite.
- **Cotisation**: membre, exercice, montant dû (barème ou exception), motif d'exception.
- **Paiement de cotisation**: cotisation, opération de caisse (SPEC 013), montant, date.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un trésorier enregistre un paiement de cotisation au téléphone en moins d'une minute.
- **SC-002**: Le total « encaissé » de l'écran Cotisations égale la somme des recettes « cotisation » de l'exercice dans la caisse (contrôle automatisé).
- **SC-003**: 100 % des accès d'un Éditeur au registre et aux cotisations sont refusés, et aucune donnée de membre n'apparaît sur le site public ni dans les journaux (tests automatisés).
- **SC-004**: Le registre de 200 membres se charge et se filtre en moins d'une seconde sur mobile.
- **SC-005**: Chaque écran du module est utilisable de bout en bout au téléphone comme sur ordinateur (parcours testés dans les deux formats).

## Assumptions

- **Cotisation unique (hypothèse)** : une seule cotisation par exercice ; les catégories de membres (étudiant, actif, bienfaiteur) sont traitées par exception au cas par cas.
- **Arrivée en cours d'exercice (hypothèse)** : cotisation due en totalité.
- **Date limite (hypothèse)** : 30 jours après le début de l'exercice.
- **Conservation (hypothèse)** : données d'un ancien membre conservées 3 ans après son départ, à confirmer par le bureau.
- **Montant de la cotisation** : non fixé ; repère `[À CONFIRMER]` jusqu'à la décision du bureau.

## Dependencies

- SPEC 001 (rôles), SPEC 002 (normalisation des numéros), SPEC 013 (caisse : chaque paiement y crée une recette). Prérequis de la SPEC 021 (table `member`).

> **Évolution** : la cotisation mensuelle, le barème par catégorie et l'écran Encaisser sont spécifiés dans [SPEC 022](../022-cotisation-mensuelle/spec.md). En cas d'écart, **la SPEC 022 l'emporte**. Règles remplacées :
>
> - **FR-003** : un montant par mois et par catégorie remplace la mensualité par défaut unique ; l'exemption n'est plus une mensualité à 0 mais un choix motivé de la fiche du membre (022, FR-001 et FR-002).
> - **FR-005** : un paiement solde les mois choisis par le trésorier, et non plus automatiquement les mois à partir de septembre ; le montant d'un mois dû ou payé ne change plus avec le barème (022, FR-003, FR-005 et FR-006).
> - **US3-3 et clarifications du 2026-12-06 sur l'excédent** : un montant supérieur au dû des mois choisis est refusé ; rien n'est plus reporté sur l'exercice suivant (022, US2-6).
> - **FR-006** : le message de relance est rédigé dans la langue du membre, avec les mois dus et leur total (022, US5). Il reste envoyé par la personne, jamais automatiquement.
