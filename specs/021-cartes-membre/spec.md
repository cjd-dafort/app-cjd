# Feature Specification: Cartes de membre vérifiables

**Feature Branch**: `021-cartes-membre`

**Created**: 2026-10-30

**Status**: Draft

**Input**: User description: "docs/specs-input/021-cartes-membre/spec-input.md (SPEC 021 — priorité P2 du module Finances, dépend des SPEC 001, 003, 014 et 008). Numéro « 016 » dans la v1.3 en ligne, renuméroté 021."

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble. Planches à lire dans l'artifact de maquette avant de coder : *BO · Mobile · Carte* et *BO · PC · Cartes* (panneau de droite), ainsi que « Carte d'un membre » (aperçu, envoi, révocation), « carte recto-verso » et « page de vérification (site) ». Les planches ne sont pas dans `docs/design/sources/` : à signaler si elles restent illisibles.

## Clarifications

### Session 2026-10-30

- Q: Une carte peut-elle être émise à un membre dont la cotisation n'est pas à jour ? → A: Oui, émission sans contrôle ; le statut de cotisation n'entre pas dans l'émission.
- Q: Quelles données une personne voit-elle en scannant le QR code ? → A: Nom, numéro de carte, statut et photo du membre. Pas de téléphone, ni d'e-mail, ni d'autre donnée.
- Q: Une carte a-t-elle une date de validité ? → A: Oui, valable une année scolaire (exercice de la SPEC 013) ; une nouvelle carte est émise à chaque exercice.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Émettre une carte de membre (Priority: P2)

Un trésorier ouvre la fiche d'un membre du registre, génère sa carte recto-verso, vérifie l'aperçu et l'envoie par WhatsApp ou par e-mail. La carte porte un QR code qui renvoie à la page de vérification.

**Why this priority**: c'est le besoin central de la SPEC ; sans émission, aucune carte n'existe à vérifier.

**Independent Test**: pour un membre actif du registre, générer la carte et vérifier qu'elle affiche le nom, le numéro de carte et un QR code.

**Acceptance Scenarios**:

1. **Given** un membre actif, **When** je demande sa carte, **Then** une carte recto-verso est générée avec un numéro unique et un QR code, et un aperçu s'affiche avant tout envoi.
2. **Given** l'aperçu validé, **When** je l'envoie par WhatsApp ou par e-mail, **Then** le message et la carte partent avec le lien de vérification.
3. **Given** une carte déjà émise pour ce membre, **When** je demande une nouvelle carte, **Then** le système propose de réémettre et de révoquer l'ancienne.

---

### User Story 2 - Révoquer une carte (Priority: P2)

Un trésorier révoque une carte perdue ou n'ayant plus lieu d'être. La page de vérification affiche alors que la carte n'est plus valable.

**Why this priority**: sans révocation, une carte perdue resterait vérifiable indéfiniment.

**Independent Test**: révoquer une carte émise, puis la vérifier : le statut affiché est « révoquée ».

**Acceptance Scenarios**:

1. **Given** une carte valide, **When** je la révoque, **Then** son statut passe à « révoquée » et l'action est journalisée.
2. **Given** une carte révoquée, **When** on la scanne, **Then** la page affiche « révoquée » sans aucune donnée sur le membre.

---

### User Story 3 - Vérifier une carte en ligne (Priority: P2)

Une personne scanne le QR code d'une carte, sur son téléphone, sans compte. La page affiche si la carte est valide, en français ou en arabe.

**Why this priority**: c'est l'usage public qui justifie la carte vérifiable.

**Independent Test**: scanner le QR code d'une carte valide depuis un téléphone ; la page affiche « Carte valide » et les seules données autorisées, en FR et en AR.

**Acceptance Scenarios**:

1. **Given** une carte valide, **When** je scanne le QR code, **Then** la page affiche « Carte valide » et les données publiques autorisées.
2. **Given** un jeton inconnu ou mal recopié, **When** j'ouvre la page, **Then** elle affiche « Carte inconnue », sans rien révéler.
3. **Given** la page ouverte en arabe, **When** je la lis, **Then** la mise en page est en sens RTL et tous les textes existent en AR.

---

### User Story 4 - Ne voir que ce que mon rôle permet (Priority: P2)

Un éditeur ne voit ni l'écran Cartes ni l'API correspondante ; un trésorier ou un administrateur y accède.

**Why this priority**: les cartes relèvent des finances (FR-005 de la SPEC 001), pas du rôle éditeur.

**Independent Test**: se connecter comme éditeur, puis comme trésorier, et comparer l'accès à l'écran Cartes.

**Acceptance Scenarios**:

1. **Given** un éditeur, **When** il appelle l'API des cartes, **Then** il reçoit 403.
2. **Given** un trésorier ou un administrateur, **When** il ouvre l'écran Cartes, **Then** la liste et les actions s'affichent.

---

### Edge Cases

- Membre sans cotisation à jour : la carte peut être émise (décision du bureau, voir Clarifications) ; le statut de cotisation n'est pas affiché sur la page publique.
- Données publiques : nom, numéro, statut et photo ; aucune autre donnée n'est exposée publiquement.
- Fin de validité : la carte expire à la fin de l'exercice ; la page de vérification affiche « expirée » après cette date.
- Jeton deviné ou énuméré en masse : la route publique est limitée en débit et le jeton n'est pas séquentiel.
- Membre supprimé ou désactivé du registre après émission : sa carte doit être révoquée, et la page indique « révoquée ».
- Carte photocopiée : la vérification confirme l'existence du jeton ; une copie reste « valide » tant que la carte n'est pas révoquée (limite assumée).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT générer, pour un membre du registre, une carte recto-verso avec un numéro de carte unique et un QR code.
- **FR-002**: Le système DOIT afficher un aperçu de la carte avant tout envoi.
- **FR-003**: Le système DOIT permettre l'envoi de la carte par WhatsApp ou par e-mail.
- **FR-004**: Le système DOIT permettre de révoquer une carte ; une carte révoquée reste visible dans l'historique du membre.
- **FR-005**: La consultation, l'émission et la révocation des cartes DOIVENT être réservées aux rôles Administrateur et Trésorier ; un Éditeur reçoit 403.
- **FR-006**: La page publique de vérification DOIT être accessible sans compte, en FR et en AR, et DOIT n'afficher que le statut (valide, révoquée, expirée, inconnue), le nom, le numéro de carte et la photo du membre.
- **FR-007**: La page de vérification DOIT afficher « révoquée » ou « inconnue » sans révéler aucune donnée du membre.
- **FR-008**: Aucune donnée de membre NE DOIT figurer dans l'API publique hors de la page de vérification, ni dans les journaux applicatifs.
- **FR-009**: Les textes visibles DOIVENT exister en FR et en AR ; la mise en page DOIT utiliser des propriétés CSS logiques (RTL).
- **FR-010**: Les écrans DOIVENT exister en mobile (390 px) ET en desktop (1440 px), livrés et testés ensemble, sans défilement horizontal de 360 à 1920 px.
- **FR-011**: Le jeton de vérification DOIT être non devinable et non séquentiel ; la route publique DOIT être limitée en débit.
- **FR-012**: Une carte DOIT avoir une validité d'une année scolaire (exercice de la SPEC 013) ; une nouvelle carte est émise à chaque exercice, et l'ancienne est alors expirée.

### Key Entities

- **Carte de membre**: un numéro unique, le membre concerné, un statut (valide ou révoquée) et les dates d'émission et de révocation. Une carte est un document : elle ne se modifie pas, on en émet une nouvelle.
- **Jeton de vérification**: la valeur portée par le QR code, distincte de tout identifiant interne.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Une carte est générée et son aperçu affiché en moins de 3 secondes pour un membre du registre.
- **SC-002**: Une carte valide scannée affiche son statut en moins de 2 secondes sur une connexion 4G.
- **SC-003**: 100 % des tests de rôle (Éditeur reçoit 403) et de non-fuite de données (page publique, journaux) passent.
- **SC-004**: La page de vérification atteint LCP < 2,5 s et une accessibilité ≥ 95 au profil Lighthouse « mobile 4G lente » et « desktop ».
- **SC-005**: Une carte révoquée est signalée comme telle sur la page publique dès la révocation.

## Assumptions

- Les membres ne se connectent pas (pas d'espace membre) ; la carte est remise par le bureau.
- Le mode d'envoi principal est WhatsApp ; l'e-mail est disponible si le membre en a une adresse.
- **Point de vigilance (non tranché)** : la photo du membre est publique sur la page de vérification. Le consentement écrit du membre à cette diffusion n'est pas encore prévu dans la spec ; à confirmer par le bureau avant mise en production (revue-securite).
- La carte affiche le nom, le numéro de carte et un QR code ; photo et logo sur la carte : à valider sur la maquette.
- La page de vérification est en français et en arabe, et n'affiche que le statut, le nom, le numéro et la photo.
- Le contenu du recto et du verso est conforme à la maquette « carte recto-verso » ; l'impression est assurée par le bureau.
- La SPEC 014 (registre des membres et cotisations) est livrée avant la SPEC 021 ; le statut de cotisation est lu depuis la SPEC 014.
- Les réponses du bureau ci-dessus sont intégrées ; aucun marqueur [NEEDS CLARIFICATION] ne reste.
