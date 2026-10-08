# Feature Specification: Authentification et gestion des utilisateurs

**Feature Branch**: `001-auth-utilisateurs`

**Created**: 2026-10-08

**Status**: Draft

**Input**: User description: "docs/specs-input/001-auth-utilisateurs/spec-input.md (SPEC 001 — priorité P1, ne dépend d'aucune autre spec)"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Se connecter par lien magique (Priority: P1)

Un membre du bureau saisit son e-mail et reçoit un lien de connexion, sans mot de passe à retenir.

**Why this priority**: la plupart des membres utilisent le backoffice au téléphone et oublient leurs mots de passe ; sans connexion, aucune autre fonction du backoffice n'est accessible.

**Independent Test**: avec un compte existant, demander un lien, l'ouvrir, arriver sur le tableau de bord.

**Acceptance Scenarios**:

1. **Given** un compte actif `dialla@…`, **When** je saisis cette adresse et valide, **Then** l'écran « Vérifiez votre boîte e-mail » s'affiche et un e-mail contenant un lien est envoyé.
2. **Given** une adresse inconnue, **When** je la saisis, **Then** le même écran s'affiche (on ne révèle pas si le compte existe) et aucun e-mail n'est envoyé.
3. **Given** un lien reçu il y a moins de 15 minutes et jamais utilisé, **When** je l'ouvre, **Then** je suis connecté et redirigé vers le tableau de bord.
4. **Given** un lien déjà utilisé ou vieux de plus de 15 minutes, **When** je l'ouvre, **Then** un message m'invite à demander un nouveau lien.

---

### User Story 2 - Se connecter par e-mail et mot de passe (Priority: P1)

Un membre qui a défini un mot de passe peut l'utiliser à la place du lien.

**Why this priority**: alternative indispensable pour les membres qui préfèrent un mot de passe ou dont la messagerie est lente.

**Independent Test**: basculer sur « Utiliser un mot de passe », se connecter.

**Acceptance Scenarios**:

1. **Given** un compte avec mot de passe, **When** je saisis les bons identifiants, **Then** je suis connecté.
2. **Given** de mauvais identifiants, **When** je valide, **Then** le message « E-mail ou mot de passe incorrect » s'affiche, sans préciser lequel est faux.
3. **Given** 5 échecs en 15 minutes pour une même adresse ou IP, **When** je réessaie, **Then** la connexion est refusée pendant 15 minutes.
4. **When** je clique « Mot de passe oublié ? », **Then** je reçois un lien magique qui me connecte et m'amène au formulaire de changement de mot de passe.

---

### User Story 3 - Inviter et gérer les membres (Priority: P1)

L'administrateur invite un membre, choisit son rôle, peut le désactiver.

**Why this priority**: il n'y a pas d'inscription publique ; sans invitation, personne d'autre que le premier administrateur ne peut utiliser le backoffice.

**Independent Test**: inviter `oumar@…` comme Éditeur ; il reçoit un e-mail, se connecte, ne voit pas « Paramètres ».

**Acceptance Scenarios**:

1. **When** l'administrateur invite une adresse avec un nom et un rôle, **Then** un compte « Invité » est créé et un e-mail d'invitation (lien valable 7 jours) est envoyé.
2. **Given** un Éditeur connecté, **When** il ouvre une URL réservée à l'administrateur, **Then** l'API répond 403 et l'interface affiche « Accès réservé aux administrateurs ».
3. **When** l'administrateur désactive un compte, **Then** les sessions ouvertes de ce compte sont fermées immédiatement.
4. **Given** un seul administrateur actif, **When** on essaie de le désactiver ou de le rétrograder, **Then** l'action est refusée.

---

### User Story 4 - Se déconnecter et gérer son compte (Priority: P2)

Un membre connecté se déconnecte et gère son mot de passe.

**Why this priority**: utile et attendu, mais le backoffice reste utilisable sans.

**Independent Test**: se déconnecter puis vérifier que le tableau de bord n'est plus accessible ; changer son mot de passe depuis un second appareil connecté.

**Acceptance Scenarios**:

1. **When** je clique « Se déconnecter », **Then** ma session est détruite et j'arrive sur l'écran de connexion.
2. **When** je définis ou change mon mot de passe, **Then** il doit faire au moins 10 caractères, et mes autres sessions sont fermées.

---

### Edge Cases

- Plusieurs liens demandés à la suite : seul le dernier est valable.
- Lien ouvert sur un autre appareil que celui qui l'a demandé : accepté (cas fréquent : demande sur PC, ouverture au téléphone).
- Session inactive depuis 30 jours : expirée.
- E-mail saisi avec majuscules ou espaces : normalisé avant comparaison.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT permettre la connexion par lien magique à usage unique, valable 15 minutes.
- **FR-002**: Le système DOIT permettre la connexion par e-mail + mot de passe pour les comptes qui en ont défini un.
- **FR-003**: Le système NE DOIT PAS révéler si une adresse correspond à un compte.
- **FR-004**: Le système DOIT limiter les tentatives : 5 échecs / 15 min par adresse et par IP ; 3 demandes de lien / 15 min par adresse.
- **FR-005**: Le système DOIT gérer deux rôles : **Administrateur** (tout) et **Éditeur** (actions, actualités, bureau, partenaires, messages).
- **FR-006**: Seul un administrateur DOIT pouvoir inviter, modifier le rôle, désactiver ou réactiver un compte.
- **FR-007**: Le système DOIT garantir qu'il reste au moins un administrateur actif.
- **FR-008**: La liste des utilisateurs DOIT afficher : nom, e-mail, rôle, méthode de connexion (lien / mot de passe), dernière activité.
- **FR-009**: Les sessions DOIVENT expirer après 30 jours d'inactivité et être révocables.
- **FR-010**: Chaque connexion, invitation, changement de rôle et désactivation DOIT être inscrit au journal d'activité.

### Key Entities

- **Utilisateur** : nom, e-mail (unique), rôle, statut (`INVITE`, `ACTIF`, `DESACTIVE`), mot de passe (facultatif, jamais stocké en clair), dernière activité, initiales (calculées).
- **Jeton de connexion** : empreinte du jeton, utilisateur, type (`CONNEXION`, `INVITATION`, `REINITIALISATION`), expiration, date d'utilisation.
- **Session** : utilisateur, date de création, dernière activité, appareil (navigateur abrégé).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un membre se connecte au téléphone en moins de 1 minute, ouverture de l'e-mail comprise.
- **SC-002**: 100 % des routes `/api/admin/**` refusent une requête sans session valide (test automatisé sur toutes les routes).
- **SC-003**: Un Éditeur ne peut atteindre aucune fonction réservée à l'administrateur, ni par l'interface ni par l'API.

## Assumptions

- Le site est bilingue FR/AR, mais le backoffice de cette spec est en français ; la traduction des écrans du backoffice relève d'une autre spec (à confirmer à `/speckit-clarify`).
- Le premier compte administrateur est créé hors de l'interface (amorçage) : aucune inscription publique n'existe (constitution, principe VII).
- Les e-mails sont envoyés par SMTP ; en développement, ils sont capturés par Mailpit (ADR-0004).
- Les mots de passe sont hachés (Argon2id ou bcrypt) et les sessions utilisent un cookie `HttpOnly; Secure; SameSite=Lax` avec protection CSRF (constitution, principe VII).
- Le « journal d'activité » (FR-010) est consultable par l'administrateur ; son écran de consultation détaillé n'est pas dans le périmètre de cette spec.

## Points ouverts

- [NEEDS CLARIFICATION: le lien magique doit-il ouvrir la session dans le navigateur où il est cliqué, même s'il diffère de celui de la demande ? — hypothèse retenue : oui, cf. cas limite « demande sur PC, ouverture au téléphone »]
