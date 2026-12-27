# Feature Specification: Modèle commun de saisie, confirmation et annulation

**Feature Branch**: `011.3-modele-saisie`

**Created**: 2026-12-27

**Status**: Clarifiée

**Input**: `docs/specs-input/011.3-modele-saisie/spec-input.md` (enfant de la SPEC 011 ; spec transverse ; priorité P1 ; dépend de la SPEC 001).

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire pleine page | `BO-Mobile-Page`, `BO-Mobile-Parametres` | `BO-PC-Page`, `BO-PC-Parametres`, `BO-PC-Bareme` |
| Saisie dans une fiche | `BO-Mobile-Bureau-Membre` | `BO-PC-Bureau-Membre`, `BO-PC-Bureau-Partenaire` |

Les noms, montants et dates dessinés sont des exemples, jamais recopiés comme contenu.

## Périmètre

Cette spec livre le **modèle** (saisie protégée, raison d'un bouton désactivé, message « Annuler », confirmation, ordre de
la touche Échap, onglets au clavier) et l'applique à deux écrans existants, qui couvrent les trois récits prioritaires :

- **Paramètres du site** : formulaire pleine page ;
- **Caisse** : fiche à côté de la liste, validation et refus d'une dépense.

Les autres écrans l'adoptent dans leur lot, qui ne redéfinit aucune de ces règles :

| Écrans | Lot |
|---|---|
| Utilisateurs, mon compte, paramètres (redessin) | 031 |
| Page d'accueil, constat, actions, actualités, recadrages (dont « Dépublier ») | 032, 006.3, 010.2 |
| Bureau (dont « Ancien »), partenaires | 033 |
| Messages (dont « Supprimer ») | 034 |
| Caisse : autres saisies (dépense, transfert, clôture) | 035, 013.4 |
| Membres, cotisations, barème, relances, cartes (dont « Révoquer ») | 036, 014.4, 021.1 |
| Rapports, subventions, transparence | 037 |

**Hors périmètre** : le redessin des écrans (lots ci-dessus), la contre-opération (SPEC 013, US5), toute nouvelle action
métier.

## Clarifications

### Session 2026-12-27

Réponses déduites des sources du projet :

- Q: Cette spec convertit-elle tous les formulaires ? → A: Non, comme la SPEC 011.2 : le modèle et une première application (Paramètres, Caisse) ; les lots 030 à 037 appliquent les règles à leurs vues (leur FR-002 renvoie ici).
- Q: « Supprimer un message » : annulation ou confirmation ? → A: Annulation pendant 8 secondes (spec fonctionnelle, point ouvert n° 39). La confirmation reste pour les autres suppressions de contenu. Application au lot 034.
- Q: Que devient la confirmation de la validation groupée (SPEC 011.2) ? → A: Elle était provisoire : la validation est réversible, donc immédiate, avec « Annuler » pendant 8 secondes pour tout le groupe.
- Q: L'annulation retarde-t-elle l'envoi de l'action ? → A: Non : l'action est faite tout de suite ; « Annuler » fait l'action inverse (note technique de la spec d'entrée).
- Q: Qui peut annuler une validation ? → A: La personne qui vient de valider, et elle seule, dans le délai ; ensuite l'écriture ne se corrige plus que par contre-opération (SPEC 013, US5).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ne pas perdre une saisie (Priority: P1)

Un membre du bureau modifie un formulaire ou une fiche ; s'il la quitte sans enregistrer, il est prévenu.

**Why this priority**: une saisie perdue se refait à la main, souvent au téléphone.

**Independent Test**: modifier un nom dans les Paramètres puis ouvrir une autre rubrique : l'avertissement propose
« Continuer » ou « Abandonner ». Commencer un motif de refus dans la fiche d'une dépense puis cliquer sur une autre ligne :
même avertissement.

**Acceptance Scenarios**:

1. **Given** une saisie modifiée, **When** je la quitte (fermeture, autre rubrique, autre ligne, retour du navigateur, touche Échap), **Then** « Des modifications ne sont pas enregistrées. » s'affiche avec « Continuer » et « Abandonner ».
2. **Given** l'avertissement, **When** je choisis « Continuer », **Then** je reste sur ma saisie intacte ; **When** je choisis « Abandonner », **Then** je vais où je voulais aller et rien n'est enregistré.
3. **Given** un formulaire pleine page modifié, **When** je clique « Annuler », **Then** les valeurs enregistrées reviennent, avec « Modifications annulées ».
4. **Given** une saisie, **When** j'enregistre, **Then** la liste ou l'écran est à jour tout de suite et la quitter ne prévient plus.
5. **Given** une saisie modifiée, **When** je ferme ou recharge l'onglet du navigateur, **Then** le navigateur demande confirmation.
6. **Given** une saisie non modifiée, ou ramenée à ses valeurs enregistrées, **When** je la quitte, **Then** rien ne m'arrête.

---

### User Story 2 - Comprendre pourquoi un bouton est grisé (Priority: P1)

**Why this priority**: sans la raison, la personne croit à une panne.

**Independent Test**: ouvrir les Paramètres sans rien changer : « Aucune modification » est écrit à côté du bouton principal.

**Acceptance Scenarios**:

1. **Given** un bouton principal désactivé, **When** je le regarde ou que j'y arrive avec un lecteur d'écran, **Then** la raison est écrite à côté et annoncée (« Aucune modification », « E-mail à corriger », « Justificatif manquant »…).
2. **Given** plusieurs raisons à la fois, **When** le bouton est désactivé, **Then** une seule est affichée : la première à corriger dans l'ordre de l'écran.
3. **Given** la cause corrigée, **When** le bouton s'active, **Then** la raison disparaît.

---

### User Story 3 - Se tromper sans conséquence (Priority: P1)

**Why this priority**: évite les confirmations répétées tout en protégeant les actions graves.

**Independent Test**: valider une dépense, cliquer « Annuler » dans les 8 secondes : elle revient dans « À valider » et le
journal d'activité garde les deux gestes.

**Acceptance Scenarios**:

1. **Given** une dépense à valider, **When** je la valide, **Then** un message nomme ce qui est fait et propose « Annuler » pendant 8 secondes.
2. **Given** ce message, **When** je clique « Annuler », **Then** la dépense revient « à valider », les soldes reprennent leur valeur et le journal trace la validation puis son annulation.
3. **Given** plusieurs dépenses validées en une fois, **When** je clique « Annuler », **Then** toutes reviennent à valider.
4. **Given** le délai passé, **When** le message disparaît, **Then** l'action reste acquise et se défait seulement par le parcours normal.
5. **Given** une action à fort effet (refuser une dépense), **When** je la demande, **Then** une confirmation nomme l'élément et la conséquence, le motif est obligatoire et le bouton nomme l'action (« Refuser la dépense »).
6. **Given** une annulation refusée (délai dépassé, mois clôturé, élément déjà changé par quelqu'un d'autre) ou sans réseau, **When** elle échoue, **Then** un message le dit, rien n'est présenté comme annulé et la liste montre l'état réel.

---

### User Story 4 - Travailler au clavier (Priority: P2)

**Why this priority**: accessibilité (constitution IV) et saisie rapide sur ordinateur.

**Independent Test**: ouvrir une fiche, une confirmation par-dessus, puis appuyer deux fois sur Échap.

**Acceptance Scenarios**:

1. **Given** plusieurs éléments ouverts, **When** j'appuie sur Échap, **Then** un seul se ferme à la fois, dans l'ordre : recadrage, éditeur, menu d'export, confirmation, avertissement, étape de la fiche, fiche.
2. **Given** un élément fermé, **When** il disparaît, **Then** le focus revient à ce qui l'avait ouvert.
3. **Given** des onglets, **When** j'utilise les flèches (inversées en arabe), Début ou Fin, **Then** l'onglet change.

### Edge Cases

- Deux personnes modifient le même élément : le second enregistrement est refusé avec un message, la saisie est conservée (verrou optimiste, SPEC 006 FR-006, étendu aux fiches : la Caisse l'a déjà, les autres fiches le reprennent dans leur lot).
- Enregistrement en échec : la saisie reste, l'avertissement reste actif.
- Une nouvelle action annulable pendant qu'un message est affiché : le nouveau message remplace l'ancien, dont l'action reste acquise.
- Changement d'écran pendant les 8 secondes : le message reste affiché et « Annuler » reste possible.
- Le pointeur ou le focus sur le message suspend son décompte à l'écran ; la limite appliquée par le serveur ne change pas.
- Session expirée pendant une saisie : la redirection vers la connexion n'est pas bloquée par l'avertissement.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** : Les boutons DOIVENT nommer leur action (« Encaisser 1 000 MRU », « Refuser la dépense »), jamais « OK » ou « Oui ».
- **FR-002** : Un message NE DOIT PAS annoncer un envoi que l'utilisateur fait lui-même (WhatsApp, e-mail) : il dit « Message prêt ».
- **FR-003** : L'annulation d'une action financière DOIT laisser une trace au journal.
- **FR-004** : Les transitions DOIVENT être désactivées avec `prefers-reduced-motion`.
- **FR-005** : Toute saisie modifiée et non enregistrée DOIT être protégée par le même avertissement, quel que soit le moyen de la quitter.
- **FR-006** : Un bouton principal désactivé DOIT afficher sa raison, reliée au bouton pour les lecteurs d'écran.
- **FR-007** : Le message « Annuler » DOIT être annoncé aux lecteurs d'écran, atteignable au clavier, et rester 8 secondes.
- **FR-008** : Le serveur DOIT refuser l'annulation d'une validation demandée par une autre personne, hors délai (8 secondes, avec une courte marge pour le réseau), sur un mois clôturé ou sur une opération modifiée depuis.
- **FR-009** : Une confirmation DOIT placer le focus sur le choix qui ne change rien.
- **FR-010** : Ces règles DOIVENT être offertes sous une forme commune, que les lots reprennent sans les redéfinir, sur téléphone et ordinateur, en mise en page lisible de droite à gauche.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** : Sur les écrans d'application, aucune saisie modifiée ne peut être perdue sans avertissement, quel que soit le moyen de la quitter.
- **SC-002** : 100 % des boutons principaux désactivés de ces écrans affichent leur raison.
- **SC-003** : Une validation faite par erreur se défait en un seul geste dans les 8 secondes, soldes revenus à l'identique.
- **SC-004** : Tous les parcours de ces écrans se font au clavier seul.
- **SC-005** : Aucun défilement horizontal de 360 à 1920 px, message « Annuler » et avertissements compris.

## Assumptions

- Comme sur la maquette, il n'y a qu'un message bref à la fois : un refus, une annulation d'opération ou « Modifications
  annulées » remplace le message précédent, et donc son « Annuler » s'il est encore affiché.
- La maquette ne dessine ni « Annuler » ni la raison dans la barre des Paramètres au téléphone : ils sont conservés,
  la spec les exigeant.

- Le backoffice reste en français ; le modèle est prêt pour une mise en page de droite à gauche (propriétés logiques).
- Les comptes, droits et le journal d'activité existants sont réutilisés.
- La marge réseau de l'annulation est fixée au plan ; elle reste de quelques secondes.
- Aucun des deux écrans d'application n'envoie de message : FR-002 s'applique aux lots (relances, partage).
- « Motif obligatoire pour une révocation » s'applique avec l'écran des cartes (lots 036 et 021.1).
