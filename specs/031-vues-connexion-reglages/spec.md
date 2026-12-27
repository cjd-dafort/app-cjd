# Feature Specification: Vues PC — connexion, comptes et paramètres

**Feature Branch**: `031-vues-connexion-reglages`

**Created**: 2026-12-27

**Status**: Draft

**Input**: `docs/specs-input/031-vues-connexion-reglages/spec-input.md`, qui regroupe les vues 001.5 « Connexion »,
001.1 « Mot de passe oublié », 001.2 « Mon compte », 001.3 « Utilisateurs : comptes », 001.4 « Rôles et
permissions » et 002.1 « Paramètres du site ». Leurs `spec-input.md` font partie de cette spec : textes, messages et
tableau des permissions y sont repris tels quels et ne sont pas recopiés ici.

**Specs parentes** : SPEC 001 (authentification et utilisateurs), SPEC 002 (paramètres du site), SPEC 011.2 (listes
sur ordinateur), 011.3 (saisie et confirmations). Leurs règles de sécurité et d'accès restent inchangées.

## Maquettes de référence *(mandatory for UI features)*

Artifact de maquette, version `1798353991-c599`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Connexion | `BO-Mobile-Connexion` (inchangée) | `BO-PC-Connexion` |
| Mot de passe oublié | `BO-Mobile-MotDePasse` (inchangée) | `BO-PC-MotDePasse` |
| Mon compte | `BO-Mobile-Compte` (inchangée) | `BO-PC-Compte` |
| Comptes | `BO-Mobile-Utilisateurs` (inchangée) | `BO-PC-Utilisateurs` |
| Rôles et permissions | `BO-Mobile-Utilisateurs`, onglet des rôles (inchangée) | `BO-PC-Utilisateurs-Roles` |
| Paramètres du site | `BO-Mobile-Parametres` (inchangée) | `BO-PC-Parametres` |

Le lot porte sur l'ordinateur. Au téléphone, rien ne change et rien ne doit régresser. Aucun défilement horizontal
de 360 à 1920 px.

## Clarifications

### Session 2026-12-27

Réponses prises d'après la carte Trello et les entrées du lot (déroulé autonome) ; réexaminables par le bureau.

- Q: Les ajouts au téléphone (bouton du nom, confirmation de désactivation, champs d'association et « Annuler » des
  paramètres) sont-ils dans le lot ? → A: Non, hors lot, comme l'indique la carte ; à traiter dans une spec mobile.
- Q: Que faire des états non dessinés (mot de passe faux, blocage après 5 échecs, lien expiré ou déjà utilisé,
  e-mail d'invitation invalide ou déjà utilisé, numéro de téléphone invalide, modification simultanée) ? → A: Le
  comportement et les messages existants sont conservés, présentés dans la nouvelle mise en page avec le style d'erreur
  de la planche. Aucun nouvel écran n'est inventé.
- Q: La planche des rôles donne à l'éditeur l'accroche et le constat, que le serveur réserve à l'administrateur. → A:
  Les droits ne changent pas (règle métier : la spec parente fait foi) et la matrice doit dire vrai : la correction
  validée le 2026-12-18 (SPEC 001.3, R3) est conservée, avec 12 lignes au lieu des 11 de la planche.
- Q: Deux administrateurs enregistrent les paramètres en même temps ? → A: Comportement de la SPEC 002 conservé (R-03) :
  le dernier enregistrement l'emporte.
- Q: La planche des comptes propose « Exporter », absent des entrées. → A: La planche fait foi (et SPEC 011.2) :
  export Excel et PDF des comptes et des permissions.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Me connecter (Priority: P1) — vue 001.5

**Why this priority**: porte d'entrée du backoffice.

**Independent Test**: se connecter par lien, puis par mot de passe.

**Acceptance Scenarios**:

1. **Given** la connexion, **When** je demande un lien, **Then** « Vérifiez votre boîte e-mail » s'affiche, que le
   compte existe ou non.
2. **Given** cet écran, **When** je clique « Utiliser une autre adresse », **Then** je reviens au formulaire.
3. **Given** un lien valide, **When** je l'ouvre, **Then** j'arrive au tableau de bord.
4. **Given** une adresse absente ou mal formée, **Then** « Saisissez une adresse e-mail valide. » s'affiche et rien
   n'est envoyé.

### User Story 2 - Retrouver mon accès (Priority: P1) — vue 001.1

**Why this priority**: sans elle, un membre du bureau reste bloqué.

**Independent Test**: demander un lien, l'ouvrir, choisir un mot de passe, arriver au tableau de bord.

**Acceptance Scenarios**:

1. **When** je clique « Recevoir le lien », **Then** l'étape 2 s'affiche, que l'adresse ait un compte ou non.
2. **When** j'ouvre le lien dans les 15 minutes, **Then** je suis connecté et l'étape 3 s'affiche.
3. **Given** un mot de passe trop court ou deux saisies différentes, **Then** la solidité ou l'écart est signalé en
   direct et « Enregistrer et continuer » reste grisé.
4. **When** je clique « Enregistrer et continuer », **Then** mes autres sessions se ferment et j'arrive au tableau de
   bord.

### User Story 3 - Gérer les comptes (Priority: P1) — vue 001.3, administrateur

**Why this priority**: l'accès du bureau au backoffice en dépend.

**Independent Test**: inviter un éditeur, changer son rôle, le désactiver, le réactiver.

**Acceptance Scenarios**:

1. **Given** la fiche d'un compte, **When** je choisis un autre rôle, **Then** « Enregistrer le rôle » devient actif.
2. **When** je clique « Désactiver », **Then** la fiche demande confirmation avec les textes de la vue, puis « Retour »
   ou « Désactiver le compte ».
3. **Given** le seul administrateur actif, **Then** les autres rôles sont grisés, la désactivation est absente et la
   fiche en donne la raison.
4. **Given** une invitation en attente, **Then** « Renvoyer l'invitation » est proposé.
5. **Given** des comptes cochés, **When** je clique « Fermer les sessions », **Then** leurs sessions sont fermées.
6. **Given** un non-administrateur, **Then** la vue et ses actions lui sont refusées par le serveur.

### User Story 4 - Renseigner les paramètres du site (Priority: P1) — vue 002.1, administrateur

**Why this priority**: les numéros de don et les contacts paraissent sur le site public.

**Independent Test**: saisir le numéro Bankily, enregistrer, le voir sur le site.

**Acceptance Scenarios**:

1. **When** je modifie un champ, **Then** « Non enregistré » s'affiche et « Enregistrer » devient actif.
2. **When** je remplis un des deux numéros de don, **Then** « 2 champs à compléter » devient « 1 champ à compléter »,
   puis disparaît au second.
3. **Given** un des deux e-mails invalide, **Then** « Enregistrer » est grisé avec « E-mail à corriger ».
4. **When** je clique « Annuler », **Then** les valeurs enregistrées reviennent et « Modifications annulées »
   s'affiche.

### User Story 5 - Gérer mon compte (Priority: P2) — vue 001.2

**Why this priority**: l'écran existe et remplit sa fonction ; c'est une mise en conformité.

**Independent Test**: définir un mot de passe, fermer une session, se déconnecter.

**Acceptance Scenarios**:

1. **Given** mon nom inchangé ou vide, **Then** « Enregistrer » est grisé ; **When** je le change, il devient actif.
2. **Given** une des deux règles non remplie, **Then** « Définir le mot de passe » est grisé.
3. **When** je définis le mot de passe, **Then** les champs se vident et les autres sessions quittent la liste.
4. **When** je ferme une session, **Then** elle quitte la liste et le nombre baisse.
5. **Given** une seule session, **Then** « Fermer les autres » est grisé.

### User Story 6 - Voir qui peut faire quoi (Priority: P2) — vue 001.4, administrateur

**Why this priority**: information de référence ; les droits sont déjà appliqués.

**Independent Test**: pour chaque case « Non autorisé », le serveur refuse le rôle concerné.

**Acceptance Scenarios**:

1. **When** j'ouvre la vue, **Then** je vois la matrice, sans pouvoir la modifier.
2. **When** je clique l'onglet « Trésorier », **Then** seules ses permissions restent.
3. **When** je cherche un mot, **Then** seules les permissions qui le contiennent restent.

### Edge Cases

- Lien de connexion expiré ou déjà utilisé ; connexion bloquée après 5 échecs : comportement existant conservé.
- Plus de 3 demandes de lien en 15 minutes : même écran, sans nouvel envoi.
- Deux administrateurs modifient les paramètres en même temps : le dernier enregistrement l'emporte.
- Chargement ou enregistrement en échec : message, « Réessayer », saisie conservée.
- Administrateur qui désactive son propre compte ou change son rôle : la règle du dernier administrateur s'applique.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Chaque vue du lot DOIT, sur ordinateur, présenter les textes, actions, états et messages de sa planche et
  de son `spec-input.md`, et respecter les `FR-xxx` de ce dernier (citées `SPEC-NNN.x/FR-xxx`).
- **FR-002**: La liste des comptes DOIT suivre la SPEC 011.2, la saisie et les confirmations la SPEC 011.3 ; ces règles
  NE DOIVENT PAS être redéfinies ici.
- **FR-003**: Le lien de connexion DOIT être à usage unique et valable 15 minutes, et les réponses NE DOIVENT PAS
  révéler si un compte existe.
- **FR-004**: Les champs de connexion DOIVENT accepter le remplissage automatique du navigateur.
- **FR-005**: La session en cours NE DOIT PAS pouvoir être fermée depuis la liste ; e-mail et rôle NE DOIVENT PAS être
  modifiables dans « Mon compte ».
- **FR-006**: Il DOIT toujours rester un administrateur actif.
- **FR-007**: Invitation, changement de rôle, désactivation, réactivation et fermeture de sessions DOIVENT être inscrits
  au journal.
- **FR-008**: La matrice des rôles DOIT venir de la même source que le contrôle d'accès du serveur, et un menu interdit
  à un rôle NE DOIT PAS apparaître dans sa navigation.
- **FR-011**: Les listes des comptes et des permissions DOIVENT s'exporter en Excel et en PDF, réservé aux
  administrateurs et inscrit au journal.
- **FR-009**: Un seul bouton DOIT enregistrer tous les groupes de paramètres.
- **FR-010**: Le nombre de champs à compléter DOIT compter les numéros Bankily et Masrvi vides et être le même partout
  où il s'affiche (paramètres, « Plus », tableau de bord).

### Key Entities

- **Compte** (existant) : nom, e-mail, rôle, statut, mode de connexion, dernière activité.
- **Session** (existante) : appareil, dernière activité, session en cours ou non.
- **Permission** (calculée) : libellé et rôles autorisés ; non modifiable.
- **Paramètres du site** (existants) : dons, contact, association, réseaux et notifications.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un membre du bureau se connecte en moins de 1 minute, réception du message comprise.
- **SC-002**: Un mot de passe oublié se remplace en moins de 3 minutes.
- **SC-003**: Un administrateur invite un membre ou change un rôle en moins de 30 secondes.
- **SC-004**: 100 % des cases « Non autorisé » correspondent à un refus du serveur.
- **SC-005**: Chaque scénario ci-dessus est couvert par un test ; aucune régression des parcours au téléphone.

## Assumptions

- Une partie des six vues est déjà livrée : le plan compare le code à chaque planche et étend l'existant.
- Les noms, numéros et dates des planches sont des exemples.
- Dépendances livrées : 011.2 (PR #91), 011.3 (PR #92).
- Hors périmètre : ajouts au téléphone, autres vues PC (lots 032 à 037).

## Alignement sur la maquette, téléphone compris (décision du 2026-12-27)

Après la revue maquette ↔ code, l'utilisateur a demandé la conformité complète aux planches `BO-PC-*` **et**
`BO-Mobile-*`. Cette décision remplace les mentions « le téléphone reste inchangé » de cette spec et, au téléphone :

- « Plus tard » disparaît de « Nouveau mot de passe », et « Retour à la connexion » de l'écran de confirmation de
  « Mot de passe oublié » (remplacé par « J'ai ouvert le lien ») ;
- la jauge de solidité laisse place au texte « N caractères · solide » ;
- la connexion affiche le logo et n'a plus l'aide « Pas de mot de passe à retenir » ;
- « J'ai ouvert le lien » remplace aussi « Utiliser une autre adresse » : l'écran envoyé n'a plus de changement
  d'adresse, sur les deux formats ;
- des champs des paramètres changent de section (adresse de réception sous « Contact », siège sous « Association ») et
  la section des réseaux s'intitule « Réseaux sociaux » ;
- la liste des comptes n'a plus de filtres (`BO-Mobile-Utilisateurs`) ;
- « Paramètres du site » et « Mon compte » prennent la barre de titre des planches ; « Annuler » et « Enregistrer le
  nom » n'apparaissent qu'avec une saisie à reprendre ou à enregistrer.

Conservé bien que non dessiné : les champs d'association et le logo des paramètres au téléphone, les sections
repliables, l'aide de l'adresse de réception, la matrice à 12 lignes.
