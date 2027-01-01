# Feature Specification: Carte d'un membre — générer, révoquer, réémettre

**Feature Branch**: `021.1-revocation-reemission`

**Created**: 2027-01-01

**Status**: Clarifiée

**Input**: `docs/specs-input/021.1-revocation-reemission/spec-input.md` (enfant de la SPEC 021, US1, US2, US4 ; priorité P1 ; dépend des SPEC 036 et 011.3).

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Carte d'un membre | `BO-Mobile-Carte` | fiche à droite de `BO-PC-Cartes` |

La carte elle-même suit `Carte-Membre`. Les noms, codes et dates dessinés sont des exemples.

## Périmètre

La SPEC 021 a livré les règles (génération, réémission, révocation, vérification publique) et un accès simple. Cette spec
redessine la **vue d'une carte** selon son état, sur les deux formats.

**Hors périmètre** : la liste des cartes et la planche A4 (SPEC 036), la boîte de photo `PhotoMembre` et le recadrage
d'une photo déjà enregistrée (SPEC 021.2), la page publique de vérification (inchangée).

## Clarifications

### Session 2027-01-01

Réponses déduites des sources du projet :

- Q: Quels motifs de révocation ? → A: Ceux de l'ordinateur sur les deux formats : « Carte perdue ou volée », « Membre exclu ou démissionnaire », « Erreur sur la carte » (point ouvert n° 43), avec « Précision (facultatif) ».
- Q: Carte active d'un membre en retard (non dessinée) ? → A: Elle reste « Active » et valable jusqu'au 31 août, avec l'alerte au trésorier (point ouvert n° 23, comportement de la SPEC 021).
- Q: « Réémettre la carte » sur une carte révoquée ? → A: Émet une nouvelle carte (même numéro, nouveau code) si la cotisation le permet. Une carte révoquée le reste. Réservé aux trésoriers et administrateurs, non annulable.
- Q: Que fait « Annuler » après une génération ? → A: La carte qui vient d'être générée est retirée : son code donne « Carte introuvable ». Le numéro de membre reste attribué (il n'est jamais réutilisé). Réservé à l'auteur, pendant le délai du message (SPEC 011.3) ; les deux actions restent au journal.
- Q: « Cliquez sur la photo pour la recadrer » avant la SPEC 021.2 ? → A: La photo à toucher ouvre le choix d'une image puis le recadrage existant. Reprendre le cadrage de la photo enregistrée relève de la 021.2.
- Q: Confirmation sur ordinateur : fenêtre ou fiche ? → A: Dans la fiche, comme la planche (titre, explication, « Retour » et action en pied).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Révoquer une carte (Priority: P1)

Un administrateur révoque une carte perdue, ou d'un membre parti, en disant pourquoi.

**Why this priority**: une carte qui circule à tort doit cesser d'être valide.

**Independent Test**: générer une carte, la révoquer ; le scan affiche « Carte révoquée ».

**Acceptance Scenarios**:

1. **Given** une carte active sur ordinateur, **When** l'administrateur clique « Révoquer », **Then** la fiche affiche « Révoquer la carte de {nom} ? », « Le prochain scan affichera « Carte révoquée ». L'action est réservée aux administrateurs et inscrite au journal. », le motif (obligatoire), « Précision (facultatif) », « Retour » et « Révoquer la carte ».
2. **Given** une carte active au téléphone, **When** l'administrateur touche « Révoquer la carte », **Then** une feuille « Révoquer la carte ? » demande le motif et la précision, avec « Annuler » et « Révoquer ».
3. **Given** un motif choisi, **When** il confirme, **Then** l'état devient « Révoquée », le message « Carte révoquée, action inscrite au journal » s'affiche sans « Annuler », et le scan suivant affiche « Carte révoquée ».
4. **Given** la confirmation ouverte, **When** il choisit « Retour » / « Annuler » ou appuie sur Échap, **Then** rien ne change.
5. **Given** un trésorier, **When** il ouvre une carte active, **Then** « Révoquer » n'est pas proposé et l'API le lui refuse.
6. **Given** une carte révoquée, **When** j'ouvre la vue, **Then** je vois « Code », « Motif » (avec la précision), « Révoquée par » et « Réémettre la carte ».

---

### User Story 2 - Réémettre une carte (Priority: P1)

Un trésorier ou un administrateur remplace une carte perdue.

**Why this priority**: le membre doit retrouver une carte valide sans que l'ancienne le reste.

**Independent Test**: réémettre, puis vérifier l'ancien code (« Carte remplacée ») et le nouveau (« Carte valide »).

**Acceptance Scenarios**:

1. **Given** une carte active, **When** je choisis « Réémettre » (« Réémettre (carte perdue) » au téléphone), **Then** « Une nouvelle carte est créée avec un nouveau code. L'ancienne affichera « Carte remplacée » au prochain scan. Le numéro de membre ne change pas. » s'affiche avant confirmation.
2. **Given** cette confirmation, **When** je confirme, **Then** « Nouvelle carte émise pour {nom} » s'affiche sans « Annuler » et le numéro de membre ne change pas.
3. **Given** une carte révoquée et une cotisation à jour, **When** je choisis « Réémettre la carte » et confirme, **Then** une nouvelle carte active est émise.
4. **Given** une carte révoquée et une cotisation qui ne le permet pas, **When** j'ouvre la vue, **Then** « Réémettre la carte » est désactivé avec la raison.

---

### User Story 3 - Voir la carte selon son état et la générer (Priority: P1)

Le trésorier voit d'un coup d'œil si la carte est active, à générer, bloquée ou révoquée, et fait l'action attendue.

**Why this priority**: c'est l'écran d'où part toute remise de carte.

**Independent Test**: ouvrir la carte de quatre membres, un par état.

**Acceptance Scenarios**:

1. **Given** une carte active sur ordinateur, **When** j'ouvre la fiche, **Then** je vois les onglets « Recto » et « Verso », l'état, la carte, « Code », « Émise le », « Vérifications », « Cotisation », les boutons « PDF », « Image », « Envoyer sur WhatsApp », « Voir la page de vérification », et en pied « Réémettre » et « Révoquer ».
2. **Given** une carte active au téléphone, **When** j'ouvre « Carte de {nom} », **Then** je vois la carte à toucher (« Touchez la carte pour voir le verso, la photo pour la modifier »), « Carte active », « Émise le … · valable jusqu'au … (exercice …). », « N° de membre », « Code », « Cotisation », « Vérifications », les boutons de remise puis « Gérer la carte ».
3. **Given** cette carte, **When** je la touche (ou l'active au clavier), **Then** elle se retourne ; le verso porte l'attestation, la vérification avec le code, le récépissé et le téléphone du club, en français et en arabe.
4. **Given** un membre éligible sans carte, **When** j'ouvre la vue, **Then** l'état est « À générer », la carte montre « QR à venir », avec « Cotisation », « Valable jusqu'au » et « Générer la carte » ; le téléphone le montre aussi.
5. **Given** un membre en retard ou partiel, **When** j'ouvre la vue, **Then** l'état est « Bloquée » avec ce qui est dû, « Carte bloquée : la cotisation n'est pas à jour. Encaissez-la pour pouvoir générer la carte. » et « Encaisser la cotisation » ; le téléphone le montre aussi.
6. **Given** « Générer la carte », **When** la carte est créée, **Then** « Carte générée pour {nom} » s'affiche avec « Annuler » pendant 8 secondes.
7. **Given** ce message, **When** je choisis « Annuler », **Then** la carte revient à « À générer » et son code donne « Carte introuvable ».

---

### User Story 4 - Remettre la carte (Priority: P2)

Le trésorier télécharge ou envoie la carte.

**Why this priority**: déjà livré par la SPEC 021 ; seuls la disposition et les messages changent.

**Independent Test**: télécharger le PDF et l'image, envoyer sur WhatsApp.

**Acceptance Scenarios**:

1. **Given** une carte active, **When** je choisis « PDF » ou « Image », **Then** le fichier se télécharge avec « Carte PDF prête » ou « Image PNG prête » ; « PDF » n'ouvre jamais la réémission.
2. **Given** une carte active, **When** je choisis « Envoyer sur WhatsApp », **Then** l'image (recto et verso) et le message sont préparés avec « Carte prête dans WhatsApp : à vous de l'envoyer ».

### Edge Cases

- Carte active d'un membre en retard : « Active » avec l'alerte, aucune révocation automatique.
- Membre « Ancien » : pas de génération ni de réémission ; la carte révoquée reste lisible.
- Cotisation exemptée : « À générer » comme une cotisation à jour.
- « Annuler » après le délai, par une autre personne, ou sur une carte déjà vérifiée par un scan : refusé avec la raison ; la carte reste.
- « Réémettre la carte » puis annulation : non proposée.
- Carte révoquée ou remplacée entre-temps par quelqu'un d'autre : l'action est refusée avec un message et la vue se recharge.
- Nom de l'auteur d'une révocation indisponible (révocation automatique ou compte supprimé) : « [À CONFIRMER] ».
- Précision vide : le motif seul s'affiche ; précision limitée à 200 caractères.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Révoquer DOIT être réservé aux administrateurs ; consulter, générer, réémettre, télécharger et envoyer, aux trésoriers et administrateurs.
- **FR-002**: Une révocation et une réémission NE DOIVENT PAS être annulables ; elles demandent une confirmation.
- **FR-003**: L'image envoyée DOIT contenir le recto et le verso.
- **FR-004**: Une révocation DOIT enregistrer un motif parmi les trois retenus et, facultativement, une précision ; la précision n'apparaît jamais sur la page publique.
- **FR-005**: La vue d'une carte révoquée DOIT montrer le code, le motif, la précision et l'auteur de la révocation.
- **FR-006**: La vue DOIT présenter les quatre états (Active, À générer, Bloquée, Révoquée) avec les informations et boutons de chacun, sur téléphone et ordinateur.
- **FR-007**: La génération DOIT être annulable pendant 8 secondes par son auteur (modèle de la SPEC 011.3) ; l'annulation est inscrite au journal.
- **FR-008**: Les messages DOIVENT être ceux de la spec d'entrée : « Carte générée pour {nom} », « Carte révoquée, action inscrite au journal », « Nouvelle carte émise pour {nom} », « Carte prête dans WhatsApp : à vous de l'envoyer », « Carte PDF prête », « Image PNG prête ».
- **FR-009**: La vue DOIT fonctionner de 360 à 1920 px sans défilement horizontal, au clavier et au lecteur d'écran.

### Key Entities

- **Carte de membre** (SPEC 021) : s'y ajoute la **précision de révocation** (facultative). L'auteur de la révocation est déjà enregistré ; il devient visible au backoffice.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un administrateur révoque une carte en moins de 30 secondes, en 3 actions au plus (ouvrir, choisir le motif, confirmer).
- **SC-002**: Une carte révoquée ou remplacée l'affiche dès le scan suivant.
- **SC-003**: 100 % des scénarios passent sur les deux formats ; 401 sans session et 403 Éditeur sur toute route ajoutée, 403 Trésorier sur la révocation.

## Assumptions

- La règle « message d'un succès annulable 8 secondes » ne s'applique qu'à la génération depuis cette vue ; la génération groupée de la liste n'est pas changée.
- Le récépissé, le téléphone et le domaine viennent des paramètres du site ; absents, ils s'affichent `[À CONFIRMER]`.
- La langue du message WhatsApp (FR ou AR, SPEC 021 FR-015) reste au choix au moment de l'envoi, même si la planche ne la dessine pas.

## Alignement sur la maquette (décision du 2027-01-01 : « suit la maquette »)

La fiche carte suit les planches BO-Mobile-Carte et BO-PC-Cartes. Conséquences :

- Au téléphone, « Retirer la photo » disparaît de la fiche (la planche le place dans la boîte photo, SPEC 021.2).
- Une carte bloquée n'a ni aperçu ni onglets ; une carte révoquée garde son QR et son code sur l'aperçu.
- Sur ordinateur, les actions sont dans un pied de fiche toujours visible.

Écarts conservés parce que la spec les impose : « Code » et « Révoquée par » sur une carte révoquée (US1-6), « Réémettre
la carte » au téléphone (US2-3), l'état nommé au téléphone (US3-4, US3-5), la précision et la langue du message.
