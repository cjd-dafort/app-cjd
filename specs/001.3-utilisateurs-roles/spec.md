# Feature Specification: Utilisateurs et rôles

**Feature Branch**: `001.3-utilisateurs-roles`

**Created**: 2026-12-18

**Status**: Draft

**Input**: `docs/specs-input/001.3-utilisateurs-roles/spec-input.md` — spec enfant de la SPEC 001 (US3, FR-005 à FR-008), priorité P1, dépend de 001.

## Clarifications

### Session 2026-12-18

Réponses prises par l'assistant (option recommandée, CLAUDE.md « Autonomie ») ; à confirmer à la porte H1.

- Q: Des rôles personnalisables sont-ils voulus plus tard ? → A: Non, trois rôles fixes en V1 (décision n° 26 de la spec fonctionnelle).
- Q: Un éditeur ou un trésorier peut-il consulter la page, même en lecture seule ? → A: Non, la page est réservée à l'administrateur (SPEC 001 FR-006 : seul l'administrateur gère les comptes).
- Q: Un administrateur peut-il se rétrograder ou se désactiver lui-même ? → A: Oui, après confirmation, s'il reste un autre administrateur actif ; sinon refusé.
- Q: Comment s'affiche une invitation dont le lien a expiré ? → A: Statut « Invitation envoyée » avec la mention « expirée » ; « Renvoyer » crée un nouveau lien de 7 jours et annule l'ancien (SPEC 001).
- Q: Peut-on inviter une adresse déjà connue (y compris un compte désactivé) ? → A: Non, refusé avec un message ; l'administrateur réactive ou gère le compte existant.

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Utilisateurs et rôles (onglets « Comptes », « Rôles et permissions ») | `BO-Mobile-Utilisateurs` | `BO-PC-Utilisateurs` |

Les deux planches sont livrées, testées et acceptées ensemble ; bascule à 1024 px ; aucun défilement horizontal de 360 à 1920 px.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Inviter et gérer les comptes (Priority: P1)

L'administrateur du bureau ouvre la page « Utilisateurs et rôles » pour voir qui a accès au backoffice, inviter un nouveau membre du bureau avec un rôle, puis gérer ce compte au fil du temps (changement de rôle, nouvelle invitation, fermeture des sessions, désactivation, réactivation), sans jamais pouvoir laisser le club sans administrateur actif.

**Why this priority**: sans cet écran, le bureau ne peut ni ouvrir l'accès à un éditeur ou au trésorier, ni le retirer à quelqu'un qui quitte le bureau ; c'est la condition de l'usage partagé du backoffice.

**Independent Test**: inviter un éditeur, changer son rôle, le désactiver puis le réactiver ; essayer de retirer le dernier administrateur.

**Acceptance Scenarios**:

1. **Given** un administrateur connecté, **When** il ouvre « Utilisateurs et rôles », **Then** il voit chaque compte avec nom, e-mail, rôle, statut (Actif, Invitation envoyée, Désactivé), méthode de connexion et dernière activité, et il peut filtrer la liste par rôle ou n'afficher que les invitations en attente.
2. **Given** un administrateur sur l'onglet « Comptes », **When** il invite un membre en saisissant nom, e-mail et rôle, **Then** un compte au statut « Invitation envoyée » apparaît et la personne reçoit par e-mail un lien valable 7 jours ; aucune inscription libre n'existe ailleurs.
3. **Given** un compte existant, **When** l'administrateur touche « Gérer », **Then** il peut changer son rôle, renvoyer l'invitation (si elle est en attente), fermer toutes ses sessions, le désactiver ou le réactiver ; chaque action est confirmée par un message et inscrite au journal d'activité.
4. **Given** un seul administrateur actif, **When** quelqu'un tente de changer son rôle ou de désactiver son compte, **Then** l'action est refusée et un message explique qu'il doit rester au moins un administrateur actif.
5. **Given** un administrateur, **When** il ouvre l'onglet « Rôles et permissions », **Then** il voit la matrice des trois rôles (Administrateur, Éditeur, Trésorier) par fonction du backoffice, en lecture seule.

---

### User Story 2 - Trouver l'écran depuis la navigation (Priority: P2)

L'administrateur atteint la page depuis le menu Réglages (PC) ou l'écran « Plus » (mobile) ; les Paramètres du site ne contiennent plus la gestion des comptes, seulement un lien vers cette page.

**Why this priority**: la page existe déjà fonctionnellement en US1 ; cette story règle son accès et retire le doublon.

**Independent Test**: depuis le menu Réglages (desktop) et l'écran « Plus » (mobile), ouvrir la page ; dans Paramètres du site, vérifier qu'il ne reste qu'un lien vers elle.

**Acceptance Scenarios**:

1. **Given** un administrateur sur desktop, **When** il ouvre le menu Réglages, **Then** une entrée « Utilisateurs et rôles » mène à la page.
2. **Given** un administrateur sur mobile, **When** il ouvre l'écran « Plus », **Then** une entrée « Utilisateurs et rôles » mène à la page.
3. **Given** un administrateur dans Paramètres du site, **When** il cherche les comptes, **Then** il ne trouve qu'un lien vers « Utilisateurs et rôles ».
4. **Given** un éditeur ou un trésorier connecté, **When** il tente d'ouvrir la page (par le menu ou l'adresse directe), **Then** l'entrée n'apparaît pas dans son menu et l'accès lui est refusé.

### Edge Cases

- Invitation d'une adresse déjà associée à un compte (actif, invité ou désactivé) : refusée avec un message ; l'administrateur gère le compte existant.
- Invitation expirée (7 jours passés) : le compte reste « Invitation envoyée » avec la mention « expirée » ; « Renvoyer » génère un nouveau lien de 7 jours et annule l'ancien.
- Administrateur qui se rétrograde ou se désactive lui-même alors qu'un autre administrateur actif existe : autorisé après confirmation ; s'il est le dernier, refusé (scénario 4).
- Deux administrateurs qui désactivent chacun l'autre en même temps : la règle « au moins un administrateur actif » tient quand même ; la seconde action est refusée.
- Désactivation d'un compte : ses sessions sont fermées immédiatement (SPEC 001) ; à la réactivation, la personne se reconnecte normalement.
- « Fermer toutes ses sessions » sur son propre compte : la session courante est aussi fermée et l'administrateur revient à l'écran de connexion.
- Liste vide pour un filtre : message « Aucun compte » explicite.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: L'écran « Utilisateurs et rôles » DOIT être une page à part entière, accessible depuis le menu Réglages (PC) et l'écran « Plus » (mobile) ; les Paramètres du site n'affichent plus qu'un lien vers elle.
- **FR-002**: Les rôles DOIVENT rester fixes en V1 (Administrateur, Éditeur, Trésorier) : on choisit le rôle d'une personne, pas ses permissions une à une. Des rôles personnalisables ne sont pas prévus (décision n° 26 de la spec fonctionnelle).
- **FR-003**: La liste DOIT afficher pour chaque compte : nom, e-mail, rôle, statut (Actif, Invitation envoyée, Désactivé), méthode de connexion (lien / mot de passe), dernière activité ; et DOIT pouvoir être filtrée par rôle et par invitation en attente.
- **FR-004**: Le système DOIT permettre à un administrateur d'inviter une personne (nom, e-mail, rôle) ; l'invitation envoie un lien valable 7 jours. Aucune inscription libre ne DOIT exister.
- **FR-005**: Seul un administrateur DOIT pouvoir voir la page, inviter, renvoyer une invitation, changer un rôle, fermer les sessions d'un compte, désactiver ou réactiver un compte.
- **FR-006**: Renvoyer une invitation DOIT générer un nouveau lien de 7 jours et invalider le précédent.
- **FR-007**: « Fermer toutes ses sessions » DOIT révoquer immédiatement toutes les sessions ouvertes du compte visé.
- **FR-008**: Le système DOIT garantir en permanence au moins un administrateur actif : changer le rôle ou désactiver le dernier administrateur actif est refusé avec un message explicatif, y compris en cas d'actions simultanées.
- **FR-009**: L'onglet « Rôles et permissions » DOIT présenter, en lecture seule, la matrice des trois rôles par fonction du backoffice, cohérente avec les droits réellement appliqués.
- **FR-010**: Chaque action de gestion (invitation, renvoi, changement de rôle, fermeture des sessions, désactivation, réactivation) DOIT être inscrite au journal d'activité (SPEC 001).
- **FR-011**: La page DOIT être disponible en français et en arabe (RTL), sur mobile et desktop à égalité.

### Key Entities

- **Compte utilisateur** : personne ayant accès au backoffice ; nom, e-mail (unique), rôle, statut, méthode de connexion, dernière activité.
- **Rôle** : valeur fixe parmi Administrateur, Éditeur, Trésorier ; détermine les fonctions accessibles.
- **Invitation** : lien à usage unique rattaché à un compte, valable 7 jours ; un renvoi remplace le précédent.
- **Session** : connexion ouverte d'un compte, révocable.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un administrateur invite un nouveau membre du bureau en moins de 1 minute, depuis l'ouverture de la page.
- **SC-002**: Dans 100 % des tentatives (tests automatisés, y compris actions simultanées), le club garde au moins un administrateur actif.
- **SC-003**: 100 % des actions de gestion réservées à l'administrateur sont refusées à un éditeur ou un trésorier.
- **SC-004**: Après « Fermer toutes ses sessions » ou une désactivation, plus aucune action n'est possible avec les sessions du compte visé, immédiatement.
- **SC-005**: L'écran est utilisable sans défilement horizontal de 360 à 1920 px, en français et en arabe, avec un score d'accessibilité ≥ 95.

## Assumptions

- La SPEC 001 est livrée : authentification, invitations, sessions, journal d'activité et rôles Administrateur/Éditeur existent ; cette spec les réorganise en page dédiée et ajoute le rôle Trésorier à la gestion des comptes (le rôle sert déjà au module Finances, SPEC 013 à 015).
- Le statut « Invité » de la SPEC 001 s'affiche « Invitation envoyée ».
- La matrice des permissions reprend les droits définis par les specs (001, 013 à 015) ; elle n'est pas modifiable.
- Le texte de l'e-mail d'invitation est celui de la SPEC 001.
