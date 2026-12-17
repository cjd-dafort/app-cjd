# Feature Specification: Cartes de membre vérifiables

**Feature Branch**: `021-cartes-membre`

**Created**: 2026-10-30 · **Révisée**: 2026-12-17 (alignement sur la spécification fonctionnelle v1.4)

**Status**: Draft

**Input**: User description: "docs/reference/specification-fonctionnelle-cjd.md v1.4, section « SPEC 021 — Cartes de membre vérifiables » (priorité P2 du module Finances, dépend des SPEC 001, 003, 014 et 008) et table des décisions (lignes 23 à 25). Les écrans détaillés de révocation et de réémission relèvent de la spec enfant 021.1."

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble. Source primaire : l'artifact de maquette ; copie de secours `docs/design/sources/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Carte d'un membre (aperçu, génération, envoi) | `BO-Mobile-Carte` | `BO-PC-Cartes` (panneau de droite) |
| Liste des cartes et impression par lot | `BO-Mobile-Cartes` | `BO-PC-Cartes` |
| Carte imprimée et image (recto, verso) | `Carte-Membre` | `Carte-Membre` |
| Page publique de vérification | `Site-Verification` | `Site-Verification-Desktop` |

La carte a un format unique (85,6 × 54 mm, format carte bancaire) : la même maquette `Carte-Membre` sert au PDF et à l'image. Les feuilles et dialogues « Révoquer » et « Réémettre » sont livrés par la SPEC 021.1.

## Clarifications

### Session 2026-10-30 (v1.3, remplacée en partie le 2026-12-17)

- Q: Une carte peut-elle être émise à un membre dont la cotisation n'est pas à jour ? → A (v1.3) : oui, sans contrôle. **Remplacée par la v1.4 (FR-002)** : la génération est réservée aux membres `ACTIF` dont la cotisation de l'exercice est À jour ou Exemptée.
- Q: Quelles données une personne voit-elle en scannant le QR code ? → A : pour une carte valide, photo, nom tel qu'imprimé, numéro de membre, catégorie et date de fin de validité ; jamais téléphone, e-mail ni montants (v1.4, FR-006).
- Q: Une carte a-t-elle une date de validité ? → A : oui, jusqu'à la fin de l'exercice (31 août, 23:59 heure de Nouakchott) ; une nouvelle carte se génère à chaque exercice.

### Décisions de la v1.4 (table des décisions)

- Carte invalidée si la cotisation n'est plus à jour après la génération ? → Non : alerte au trésorier, la carte reste valide jusqu'au 31 août.
- Carte dans Google Wallet / Apple Wallet ? → Hors V1 : PDF, planche A4 et image WhatsApp.
- Contact du club imprimé au verso → `[TÉLÉPHONE DU CLUB]` : repère `[À CONFIRMER]` tant que le paramètre n'est pas renseigné.

### Session 2026-12-17

- Q: En quelle langue est l'interface du backoffice pour les cartes ? → A: français seulement (spec technique, « Langue de l'interface ») ; la carte elle-même est bilingue FR/AR, la page publique de vérification existe en FR et en AR.
- Q: Comment connaître la langue du membre pour le message WhatsApp, alors que le registre (SPEC 014) n'en enregistre pas ? → A: le trésorier choisit FR ou AR au moment de l'envoi, français par défaut ; aucune colonne de langue n'est ajoutée au registre.
- Q: Quel statut affiche une carte d'un exercice passé ? → A: « Carte expirée », dès que sa fin de validité est dépassée, même si une carte plus récente existe ; « Remplacée » ne résulte que d'une réémission.
- Q: Un membre « Ancien » redevenu « Actif » retrouve-t-il sa carte révoquée ? → A: non, une carte révoquée le reste ; une nouvelle carte se génère (même numéro de membre) si la cotisation est à jour.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Générer la carte d'un membre à jour (Priority: P1)

Un trésorier ouvre la carte d'un membre depuis « Cartes de membre » (menu Finances) ou depuis le registre des cotisations, voit l'aperçu et génère la carte, qu'il télécharge en PDF ou en image.

**Why this priority**: sans génération, aucune carte n'existe à remettre ni à vérifier.

**Independent Test**: pour un membre à jour de sa cotisation 2026-2027, générer la carte ; le PDF contient le recto et le verso, et le QR code ouvre une page « Carte valide ».

**Acceptance Scenarios**:

1. **Given** un membre actif à jour (ou exempté) pour l'exercice en cours, **When** j'ouvre sa carte, **Then** je vois l'aperçu et le bouton « Générer la carte ».
2. **Given** ce membre, **When** je génère la carte, **Then** elle reçoit un numéro de membre permanent (`CJD-0042`), un code de vérification unique (`K7QF-3M9P-X2TA`) et une fin de validité au 31 août de l'exercice, et je peux la télécharger en PDF ou en image.
3. **Given** un membre en retard ou partiel, **When** j'ouvre sa carte, **Then** le bouton est désactivé avec la raison (« Cotisation d'octobre due : 500 MRU ») et un lien vers l'encaissement (SPEC 014).
4. **Given** un membre sans photo, **When** j'ouvre sa carte, **Then** la carte affiche ses initiales et je peux ajouter une photo (recadrage carré).
5. **Given** un membre qui a déjà une carte active pour l'exercice, **When** j'ouvre sa carte, **Then** je vois cette carte et je ne peux pas en générer une seconde (seule la réémission, SPEC 021.1, la remplace).

---

### User Story 2 - Remettre la carte (Priority: P1)

Le trésorier envoie la carte par WhatsApp ou imprime une planche de cartes pour plusieurs membres.

**Why this priority**: la carte n'a de valeur qu'une fois entre les mains du membre.

**Independent Test**: au téléphone et sur ordinateur, toucher « Envoyer sur WhatsApp » ; sélectionner trois membres et imprimer une planche.

**Acceptance Scenarios**:

1. **Given** une carte générée, **When** je touche « Envoyer sur WhatsApp » au téléphone, **Then** le partage du téléphone s'ouvre avec l'image de la carte (recto et verso) et un message prérempli dans la langue choisie (FR par défaut, ou AR).
2. **Given** une carte générée, **When** je clique « Envoyer sur WhatsApp » sur ordinateur, **Then** l'image est téléchargée et WhatsApp Web s'ouvre sur la conversation du membre avec le message prérempli.
3. **Given** plusieurs cartes actives sélectionnées, **When** je choisis « Imprimer une planche », **Then** un PDF A4 de 10 cartes par page est produit (rectos, puis versos dans l'ordre miroir pour l'impression recto-verso), avec traits de coupe.

---

### User Story 3 - Vérifier une carte (Priority: P1)

Toute personne scanne le QR code d'une carte avec l'appareil photo de son téléphone, sans compte, et voit le statut de la carte en français ou en arabe.

**Why this priority**: c'est l'usage public qui justifie la carte vérifiable.

**Independent Test**: scanner le QR d'une carte valide, d'une carte expirée et d'une carte révoquée ; chaque cas affiche le bon statut.

**Acceptance Scenarios**:

1. **Given** une carte valide, **When** je scanne son QR code, **Then** la page affiche « Carte valide », la photo, le nom tel qu'il figure sur la carte, le numéro de membre, la catégorie et « valable jusqu'au 31 août 2027 ».
2. **Given** une carte expirée, révoquée ou remplacée, **When** je la vérifie, **Then** la page affiche « Carte expirée », « Carte révoquée » ou « Carte remplacée par une carte plus récente », sans photo ni donnée du membre.
3. **Given** un QR illisible, **When** je saisis le code imprimé au verso sur la page « Vérifier une carte », **Then** j'obtiens le même résultat.
4. **Given** un code qui n'existe pas, **When** je le vérifie, **Then** la page affiche « Carte introuvable » et invite à contacter le club.
5. **Given** la page ouverte en arabe, **When** je la lis, **Then** la mise en page est de droite à gauche et tous les textes existent en arabe.

---

### User Story 4 - Révoquer ou remplacer une carte (Priority: P1)

Un administrateur révoque une carte ; un trésorier ou un administrateur la réémet. Le passage d'un membre à « Ancien » révoque sa carte automatiquement. Les écrans détaillés (feuille mobile, dialogue desktop, choix du motif) sont livrés par la SPEC 021.1 ; cette spec livre les règles et leur effet sur la vérification.

**Why this priority**: sans révocation, une carte perdue ou d'un membre parti resterait valide jusqu'au 31 août.

**Independent Test**: révoquer une carte puis la vérifier (« Carte révoquée ») ; réémettre une carte puis vérifier l'ancienne (« Carte remplacée ») ; passer un membre « Ancien » puis vérifier sa carte.

**Acceptance Scenarios**:

1. **Given** une carte active, **When** un administrateur la révoque avec un motif, **Then** le scan suivant affiche « Carte révoquée ».
2. **Given** une carte active, **When** un trésorier ou un administrateur la réémet, **Then** une nouvelle carte avec un nouveau code est créée, l'ancienne passe « Remplacée » et le numéro de membre ne change pas.
3. **Given** un membre avec une carte active, **When** il passe « Ancien » (SPEC 014), **Then** sa carte est révoquée automatiquement avec le motif « Départ du club ».
4. **Given** un trésorier, **When** il tente de révoquer une carte, **Then** l'action lui est refusée (403).

---

### User Story 5 - Ne voir que ce que mon rôle permet (Priority: P1)

Un éditeur ne voit ni l'écran Cartes ni l'API correspondante ; un trésorier ou un administrateur y accède.

**Why this priority**: les cartes relèvent du module Finances, réservé aux trésoriers et administrateurs.

**Independent Test**: se connecter comme éditeur, puis comme trésorier, et comparer l'accès à l'écran et à l'API des cartes.

**Acceptance Scenarios**:

1. **Given** un éditeur, **When** il appelle l'API des cartes, **Then** il reçoit 403 ; sans session, 401.
2. **Given** un trésorier ou un administrateur, **When** il ouvre « Cartes de membre », **Then** la liste et les actions permises par son rôle s'affichent.

---

### Edge Cases

- Nouvel exercice : les cartes de l'exercice précédent expirent le 31 août à 23:59 (heure de Nouakchott) ; une nouvelle carte se génère une fois la cotisation du nouvel exercice à jour.
- Membre qui tombe en retard après la génération, ou recette de cotisation annulée dans la caisse (SPEC 013) : la carte reste valide jusqu'à sa fin de validité ; le trésorier voit l'alerte « carte active, cotisation en retard » dans la liste des cartes. Aucune révocation automatique.
- Nom long : deux lignes au maximum, puis réduction de la taille du texte ; jamais coupé au milieu d'un mot.
- Photo absente : initiales sur fond bleu ; la page de vérification n'affiche alors pas de photo.
- Code saisi en minuscules, avec ou sans tirets, avec `O` au lieu de `0`, `I` ou `L` au lieu de `1` : accepté.
- Essais répétés de codes : au plus 20 vérifications par minute et par adresse IP ; au-delà, message « Réessayez dans une minute ».
- Une seule carte active par membre et par exercice.
- Carte d'un exercice passé : « Carte expirée » dès la fin de validité dépassée, même si une carte plus récente existe.
- Membre « Ancien » redevenu « Actif » : la carte révoquée le reste ; une nouvelle carte se génère avec le même numéro de membre.
- Carte photocopiée : une copie reste « valide » tant que la carte n'est pas révoquée (limite assumée).
- Membre sans numéro WhatsApp : le bouton « Envoyer sur WhatsApp » ouvre le partage sans destinataire (téléphone) ou WhatsApp Web sans conversation (ordinateur).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT attribuer à chaque membre, à sa première carte, un **numéro de membre** permanent `CJD-NNNN`, jamais réutilisé ni modifié.
- **FR-002**: Le système DOIT permettre de générer une carte seulement pour un membre `ACTIF` dont la cotisation de l'exercice en cours est À jour ou Exemptée (SPEC 014) ; sinon, il DOIT afficher la raison du refus et un lien vers l'encaissement.
- **FR-003**: Une carte DOIT contenir au recto : logo et nom du club en français et en arabe, « Carte de membre / بطاقة عضو », photo ou initiales, nom, catégorie, numéro de membre, exercice, date de fin de validité, QR code, code de vérification lisible ; au verso : texte d'attestation FR/AR, mode de vérification, numéro de récépissé, contact du club. Une donnée de club manquante s'imprime `[À CONFIRMER]`.
- **FR-004**: Le QR code DOIT contenir uniquement l'URL de vérification du site suivie du code ; aucune donnée personnelle n'est encodée dans le QR.
- **FR-005**: Le code de vérification DOIT être aléatoire, non devinable (60 bits, 12 caractères en base 32 de Crockford, affiché `XXXX-XXXX-XXXX`) et unique ; la saisie DOIT être normalisée (majuscules, sans tirets, `O`→`0`, `I`/`L`→`1`).
- **FR-006**: La page publique de vérification DOIT afficher le statut au moment de la consultation (Valide, Expirée, Révoquée, Remplacée, Introuvable) et, seulement pour une carte valide : photo, nom tel qu'imprimé, numéro de membre, catégorie, date de fin de validité. Elle n'affiche jamais téléphone, e-mail ni montants. Elle est en FR et en AR, accessible sans compte, et n'est pas indexée par les moteurs de recherche.
- **FR-007**: Le système DOIT produire la carte en **PDF** (une carte, recto et verso, 85,6 × 54 mm avec fond perdu de 2 mm), en **planche A4** de 10 cartes par page (rectos puis versos en ordre miroir, traits de coupe) et en **image** (recto au-dessus du verso) pour WhatsApp.
- **FR-008**: Un administrateur DOIT pouvoir révoquer une carte (motif obligatoire) ; un trésorier ou un administrateur DOIT pouvoir réémettre une carte (nouveau code, ancienne carte « Remplacée », même numéro de membre).
- **FR-009**: Chaque génération, réémission, révocation et impression par lot DOIT être inscrite au journal d'activité (SPEC 011). Les vérifications publiques sont comptées par carte (nombre et date de la dernière), sans enregistrer l'adresse IP.
- **FR-010**: La photo du membre DOIT être stockée dans l'espace privé des médias (SPEC 003) et n'être servie publiquement que via la vérification d'une carte valide.
- **FR-011**: Le passage d'un membre à « Ancien » (SPEC 014) DOIT révoquer automatiquement sa carte active avec le motif « Départ du club ».
- **FR-012**: La consultation, la génération, l'envoi, l'impression et la réémission des cartes DOIVENT être réservés aux rôles Trésorier et Administrateur ; un Éditeur reçoit 403, un visiteur sans session 401.
- **FR-013**: La liste des cartes DOIT pouvoir être filtrée par exercice et par statut, et signaler les cartes actives dont la cotisation est en retard.
- **FR-014**: La vérification publique DOIT être limitée à 20 requêtes par minute et par adresse IP, avec le message « Réessayez dans une minute » au-delà.
- **FR-015**: Le message WhatsApp prérempli DOIT exister en français et en arabe, au choix du trésorier au moment de l'envoi (français par défaut), et contenir le lien de vérification de la carte.
- **FR-016**: La page publique de vérification et la carte DOIVENT exister en FR et en AR, la page fonctionnant de droite à gauche en arabe ; le backoffice est en français seulement ; les écrans DOIVENT exister en mobile (390 px) ET en desktop (1440 px), sans défilement horizontal de 360 à 1920 px.
- **FR-017**: Aucune donnée de membre NE DOIT figurer dans les réponses publiques hors du cas d'une carte valide, ni dans les journaux applicatifs.

### Key Entities

- **Carte de membre** : membre, exercice, code de vérification, émise le, valable jusqu'au, statut (Active, Révoquée, Remplacée ; « Expirée » se déduit de la date), motif et date de révocation, carte qui la remplace, nombre de vérifications, date de la dernière vérification. Une carte ne se modifie pas : on en réémet une nouvelle.
- **Membre** (SPEC 014) : s'y ajoutent le numéro de membre (attribué à la première carte) et la photo (facultative).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Le trésorier génère et envoie la carte d'un membre à jour en moins d'une minute, au téléphone comme sur ordinateur.
- **SC-002**: Le QR code imprimé (au moins 18 mm de côté) est lu du premier coup par l'appareil photo natif d'au moins 3 téléphones Android et iOS d'entrée de gamme.
- **SC-003**: La page de vérification s'affiche en moins de 2 secondes sur une connexion 3G ; LCP < 2,5 s et accessibilité ≥ 95 aux profils « mobile 4G lente » et « desktop ».
- **SC-004**: Une carte révoquée affiche « Carte révoquée » dès le scan suivant la révocation.
- **SC-005**: 100 % des tests de rôle (403 Éditeur, 401 sans session, 403 Trésorier sur la révocation) et de non-fuite de données (réponse publique, journaux) passent.

## Assumptions

- Les membres ne se connectent pas (pas d'espace membre) ; la carte est remise par le bureau. L'envoi par e-mail de la v1.3 est retiré : la v1.4 ne prévoit que WhatsApp, le PDF et la planche A4.
- Découpage avec la SPEC 021.1 : la présente spec livre les règles de révocation et de réémission (API, effet sur la vérification, révocation automatique, journal) et un accès simple depuis la carte d'un membre ; la SPEC 021.1 livre les feuilles et dialogues dessinés (choix du motif parmi une liste).
- Le numéro de récépissé, le contact du club et l'adresse du site viennent des paramètres du site ; absents, ils s'affichent `[À CONFIRMER]`.
- **Point de vigilance (non tranché)** : la photo du membre est visible publiquement sur la page de vérification d'une carte valide. Le consentement écrit du membre à cette diffusion n'est pas prévu par la spec fonctionnelle ; à confirmer par le bureau avant la mise en production.
- La SPEC 014 (registre des membres et cotisations) est livrée ; le statut de cotisation et le passage « Ancien » en sont lus.
- Aucun marqueur [NEEDS CLARIFICATION] ne reste : la seule question ouverte de la v1.4 (invalidation en cas de retard) est tranchée par la table des décisions.
