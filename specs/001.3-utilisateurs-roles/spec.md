# Feature Specification: Utilisateurs et rôles (enfant de la SPEC 001)

**Feature Branch**: `001.3-utilisateurs-roles`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "SPEC 001.3" — `docs/specs-input/001.3-utilisateurs-roles/spec-input.md` (SPEC 001.3 —
Utilisateurs et rôles, enfant de la 001 US3 / FR-005 à FR-008, priorité P1, dépend de 001)

**Spec parente** : SPEC 001 — Authentification et utilisateurs (`specs/001-auth-utilisateurs/`), User Story 3. La
SPEC 001 a livré les comptes, l'invitation et les rôles ; le rôle Trésorier a été ajouté par les specs Finances
(013 à 015). La présente spec **étend** cette gestion et en fait un écran à part entière ; elle ne la remplace pas.

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble ; aucun
défilement horizontal de 360 à 1920 px.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Utilisateurs et rôles (onglets Comptes, Rôles et permissions) | `BO-Mobile-Utilisateurs` | `BO-PC-Utilisateurs` |

## Clarifications

### Session 2026-12-18

- Q: Comment s'affiche une invitation dont le lien a expiré (plus de 7 jours) ? → A: (hypothèse) le compte reste au
  statut Invitation envoyée avec la mention « expirée » ; « Renvoyer l'invitation » reste proposé ; il est compté dans
  le filtre « Invitations ».
- Q: Le changement de rôle ou la désactivation d'un compte invité est-il possible ? → A: (hypothèse) oui : on peut
  changer le rôle d'un compte invité (le lien en cours reste valable) ; le désactiver invalide son lien d'invitation.
- Q: Un administrateur peut-il agir sur son propre compte ? → A: (hypothèse) oui, sauf s'il est le dernier
  administrateur actif ; s'il ferme ses sessions, il est déconnecté aussitôt. Mise à jour du 2026-12-18 : l'écran
  ne propose plus « Désactiver le compte » sur son propre compte (maquette).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Voir et filtrer les comptes (Priority: P1)

Un administrateur ouvre « Utilisateurs et rôles » depuis le menu Réglages (desktop) ou l'écran Plus (mobile) et voit
tous les comptes du bureau avec leur rôle et leur statut.

**Why this priority**: sans la liste, aucune gestion n'est possible ; c'est le socle de l'écran.

**Independent Test**: avec trois comptes (un actif, une invitation en attente, un désactivé), ouvrir l'écran, vérifier
les colonnes, filtrer par rôle puis par invitation.

**Acceptance Scenarios**:

1. **Given** un administrateur connecté, **When** il ouvre « Utilisateurs et rôles », **Then** chaque compte affiche
   nom, e-mail, rôle, statut (Actif, Invitation envoyée, Désactivé), méthode de connexion (lien ou mot de passe) et
   dernière activité.
2. **Given** la liste, **When** il filtre par un rôle, **Then** seuls les comptes de ce rôle restent ; **When** il
   filtre « Invitations », **Then** seuls les comptes au statut Invitation envoyée restent.
3. **Given** la page Paramètres du site, **When** l'administrateur l'ouvre, **Then** la gestion des utilisateurs n'y
   figure plus, seulement un lien vers « Utilisateurs et rôles ».
4. **Given** un éditeur ou un trésorier connecté, **When** il tente d'ouvrir l'écran, **Then** l'accès est refusé et
   l'entrée de menu ne lui est pas proposée.

---

### User Story 2 - Inviter un membre du bureau (Priority: P1)

L'administrateur invite une personne en saisissant son nom, son e-mail et son rôle ; elle reçoit un lien d'accès.

**Why this priority**: c'est la seule porte d'entrée au backoffice (pas d'inscription libre).

**Independent Test**: inviter un éditeur ; un e-mail part avec un lien valable 7 jours ; le compte apparaît au statut
Invitation envoyée.

**Acceptance Scenarios**:

1. **When** l'administrateur invite un membre (nom, e-mail, rôle), **Then** la personne reçoit un lien valable
   7 jours et le compte apparaît au statut Invitation envoyée.
2. **Given** un e-mail déjà utilisé par un compte, **When** il l'invite, **Then** l'invitation est refusée avec un
   message clair.
3. **Given** un lien d'invitation de plus de 7 jours, **When** la personne l'ouvre, **Then** il est refusé et elle
   est invitée à demander un nouveau lien.
4. **Given** le site public et l'écran de connexion, **Then** aucune inscription libre n'est possible.

---

### User Story 3 - Gérer un compte (Priority: P1)

Via « Gérer » sur un compte, l'administrateur change le rôle, renvoie l'invitation, ferme toutes les sessions,
désactive ou réactive le compte ; le système empêche de perdre le dernier administrateur actif.

**Why this priority**: la sécurité du backoffice repose sur la capacité à retirer ou ajuster un accès vite.

**Independent Test**: changer le rôle d'un éditeur, le désactiver puis le réactiver ; tenter de rétrograder ou de
désactiver le seul administrateur actif.

**Acceptance Scenarios**:

1. **When** l'administrateur touche « Gérer » sur un compte, **Then** il peut changer son rôle, renvoyer l'invitation
   (compte au statut Invitation envoyée), fermer toutes ses sessions, le désactiver ou le réactiver.
2. **Given** un renvoi d'invitation, **Then** un nouveau lien valable 7 jours part et l'ancien lien n'est plus
   valable.
3. **Given** « Fermer toutes les sessions », **Then** la personne est déconnectée sur tous ses appareils à sa
   prochaine action.
4. **Given** un compte désactivé, **Then** il ne peut plus se connecter et ses sessions sont fermées ; réactivé, il
   peut se reconnecter.
5. **Given** le seul administrateur actif, **Then** son rôle ne peut pas changer et son compte ne peut pas être
   désactivé ; un message explique pourquoi.
6. **Given** toute action de cette story, **Then** elle est inscrite au journal d'activité.

---

### User Story 4 - Consulter la matrice des rôles (Priority: P2)

L'administrateur ouvre l'onglet « Rôles et permissions » pour voir ce que chaque rôle peut faire.

**Why this priority**: aide à choisir le bon rôle ; lecture seule, utile mais non bloquante.

**Independent Test**: ouvrir l'onglet ; la matrice montre les trois rôles en colonnes et les fonctions en lignes.

**Acceptance Scenarios**:

1. **When** il ouvre l'onglet « Rôles et permissions », **Then** il voit la matrice des trois rôles (Administrateur,
   Éditeur, Trésorier) par fonction du backoffice, en lecture seule.
2. **Given** la matrice affichée, **Then** elle correspond aux droits réellement appliqués par le système.

### Edge Cases

- Deux administrateurs actifs : l'un rétrograde l'autre, puis tente de se rétrograder lui-même → refusé (dernier
  administrateur).
- « Désactiver le compte » n'est pas proposé sur son propre compte, qui porte la mention « (vous) » (maquette,
  décision du 2026-12-18) ; l'API garde la règle du dernier administrateur actif (désactivation de soi refusée s'il
  est le seul, autorisée sinon, avec fermeture de sa session).
- Renvoi d'invitation sur un compte déjà actif → action non proposée.
- Invitation expirée → mention « expirée » à côté du statut Invitation envoyée ; renvoi possible.
- Désactivation d'un compte invité → son lien d'invitation n'est plus valable ; réactivé, il faut renvoyer
  l'invitation.
- Changement de rôle d'une personne connectée → ses sessions sont fermées ; elle se reconnecte avec son nouveau rôle.
- Liste vide pour un filtre → message « aucun compte » plutôt qu'un tableau vide.
- Nom long ou e-mail long (y compris en caractères arabes) → pas de défilement horizontal, texte tronqué ou replié.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: L'écran DOIT être une page à part entière, accessible depuis le menu Réglages (desktop) et l'écran Plus
  (mobile) ; les Paramètres du site n'affichent plus qu'un lien vers elle.
- **FR-002**: Les rôles DOIVENT rester fixes en V1 (Administrateur, Éditeur, Trésorier) : on choisit le rôle d'une
  personne, pas ses permissions une à une.
- **FR-003**: Seul un administrateur DOIT pouvoir voir l'écran et effectuer les actions qu'il propose.
- **FR-004**: La liste DOIT afficher nom, e-mail, rôle, statut (Actif, Invitation envoyée, Désactivé), méthode de
  connexion et dernière activité, et DOIT pouvoir être filtrée par rôle et par invitation en attente.
- **FR-005**: L'invitation DOIT demander nom, e-mail (unique) et rôle, et envoyer un lien valable 7 jours ; aucune
  inscription libre n'existe.
- **FR-006**: L'action « Gérer » DOIT permettre : changer le rôle, renvoyer l'invitation (si en attente), fermer
  toutes les sessions, désactiver, réactiver.
- **FR-007**: Le renvoi d'une invitation DOIT invalider le lien précédent ; une invitation expirée DOIT être signalée
  « expirée » dans la liste.
- **FR-008**: La désactivation DOIT fermer toutes les sessions du compte, invalider une invitation en cours et
  empêcher toute nouvelle connexion.
- **FR-009**: Le système DOIT garantir qu'il reste au moins un administrateur actif : changement de rôle et
  désactivation du dernier sont refusés avec un message explicatif.
- **FR-010**: L'onglet « Rôles et permissions » DOIT afficher, en lecture seule, la matrice des trois rôles par
  fonction, cohérente avec les droits appliqués.
- **FR-011**: Chaque invitation, renvoi, changement de rôle, fermeture de sessions, désactivation et réactivation
  DOIT être inscrit au journal d'activité.
- **FR-012**: L'écran DOIT être livré en mobile et desktop, conformément aux planches de référence ; l'interface est
  en français comme le reste du backoffice (le bilinguisme FR/AR de la constitution I vise le site public).

### Key Entities

- **Utilisateur** (existant, SPEC 001) : nom, e-mail unique, rôle, statut, méthode de connexion, dernière activité.
- **Rôle** : Administrateur, Éditeur, Trésorier ; ensemble fixe en V1.
- **Invitation** (jeton de type invitation, SPEC 001) : utilisateur, expiration à 7 jours, une seule valable à la fois.
- **Session** (existant) : utilisateur, appareil, dernière activité ; révocable en bloc.
- **Matrice des permissions** : correspondance fixe rôle × fonction, affichée en lecture seule.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un administrateur invite un nouveau membre en moins d'une minute, sur mobile comme sur desktop.
- **SC-002**: Un accès peut être retiré (désactivation ou fermeture des sessions) en moins de 30 secondes, et prend
  effet à la prochaine action de la personne.
- **SC-003**: 100 % des tentatives de retirer le dernier administrateur actif sont refusées avec une explication.
- **SC-004**: 100 % des actions de gestion apparaissent au journal d'activité.
- **SC-005**: Aucun utilisateur non administrateur ne peut voir l'écran ni appeler ses actions.
- **SC-006**: L'écran ne présente aucun défilement horizontal de 360 à 1920 px.

## Assumptions

- **Rôles personnalisables** : hors périmètre V1 (marqueur du spec-input résolu en hypothèse) ; l'éventualité de
  rôles sur mesure plus tard reste `[À CONFIRMER]` et ne change pas cette spec.
- Le rôle Trésorier existe déjà (specs Finances) ; la matrice reflète les droits actuels sans les modifier.
- La gestion des utilisateurs déjà livrée par la SPEC 001 dans les Paramètres du site est déplacée, pas dupliquée.
- Le journal d'activité, l'envoi d'e-mails et les sessions révocables existent (SPEC 001).
- Le filtre « par invitation » montre les comptes au statut Invitation envoyée.
- La suppression définitive d'un compte est hors périmètre (désactivation seulement).
