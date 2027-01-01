# Feature Specification: Photo de la carte de membre

**Feature Branch**: `021.2-photo-carte`

**Created**: 2027-01-01

**Status**: Clarifiée

**Input**: `docs/specs-input/021.2-photo-carte/spec-input.md` (enfant de la SPEC 021, US1-4 ; priorité P2 ; dépend des SPEC 021.1 et 003.1).

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Photo du membre | `PhotoMembre`, ouvert depuis `BO-Mobile-Carte` | recadrage ouvert depuis la fiche de `BO-PC-Cartes` |

Les noms, numéros et photos dessinés sont des exemples.

## Périmètre

La SPEC 021 enregistre une photo carrée, sans pouvoir la reprendre. Cette spec donne la vue complète : ajouter,
recadrer au format 4:5 (celui de l'emplacement sur la carte), remplacer et retirer la photo, sans changer le code de
vérification.

**Hors périmètre** : les autres photos du site (SPEC 003 et 003.1), la liste des cartes, la page de vérification
(inchangée : elle affiche la photo courante).

## Clarifications

### Session 2027-01-01

Réponses déduites des sources du projet :

- Q: Que reprend « recadrer » sur une photo enregistrée ? → A: La photo d'origine, conservée dans l'espace privé avec son cadrage ; on peut donc élargir le cadre.
- Q: Photos carrées déjà enregistrées ? → A: Elles restent affichées ; les recadrer part du carré, centré en 4:5.
- Q: Limite de poids ? → A: 5 Mo sur les deux formats.
- Q: Qui peut modifier la photo ? → A: Trésoriers et administrateurs, comme en SPEC 021.
- Q: Où annuler ? → A: Sur ordinateur, enregistrement et retrait sont annulables 8 secondes ; au téléphone, la suppression demande une confirmation et n'est pas annulable (planches).
- Q: Fenêtre d'ajout sur ordinateur ? → A: Aucune : « Ajouter une photo » ouvre le choix du fichier puis l'écran de recadrage (planche `BO-PC-Cartes`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ajouter une photo (Priority: P1)

Un trésorier ajoute la photo d'un membre depuis sa carte et la cadre.

**Why this priority**: sans photo, la carte ne permet pas de reconnaître son porteur.

**Independent Test**: ajouter une photo à une carte sans photo ; la carte et la liste l'affichent.

**Acceptance Scenarios**:

1. **Given** une carte sans photo, **When** je la regarde, **Then** l'emplacement propose « Ajouter une photo ».
2. **Given** le téléphone, **When** je touche l'emplacement, **Then** une feuille « Ajouter une photo » (nom et n° du membre) propose « Prendre une photo » et « Choisir dans la galerie », avec « Prenez le visage de face, bien éclairé. Vous pourrez recadrer juste après. ».
3. **Given** un fichier choisi, **When** il est lu, **Then** le recadrage s'ouvre tout de suite, au format 4:5.
4. **Given** le recadrage au téléphone, **When** je zoome (« Zoom · {n} % », 100 à 300), glisse la photo ou utilise les quatre flèches, **Then** le cadrage change sans jamais sortir de la photo ; « Choisir une autre photo » la remplace.
5. **Given** le recadrage sur ordinateur, **Then** l'écran « Recadrer la photo » montre la photo à cadrer, « Aperçu de la carte » / « La carte, recto » mis à jour en direct, « Recentrer », « Remplacer », « Annuler » et « Utiliser ce cadrage ».
6. **Given** une carte active, **When** j'enregistre, **Then** le code ne change pas et je lis, au téléphone « Photo enregistrée. Le code reste le même : téléchargez à nouveau la carte pour l'imprimer. », sur ordinateur « Photo enregistrée : téléchargez à nouveau la carte pour l'imprimer ».
7. **Given** un fichier refusé au téléphone, **Then** « Ce fichier n'est pas une photo JPG, PNG ou WebP. Choisissez-en un autre. », « Cette photo dépasse 5 Mo. Choisissez une photo plus légère. » ou « La photo n'a pas pu être lue. Réessayez. » ; sur ordinateur « Choisissez une image JPG, PNG ou WebP », « Cette image ne s'ouvre pas. Essayez-en une autre. » ou le message des 5 Mo.

---

### User Story 2 - Modifier la photo (Priority: P1)

Le trésorier reprend le cadrage ou remplace la photo.

**Why this priority**: un visage mal cadré rend la carte inutilisable.

**Independent Test**: rouvrir une photo enregistrée, changer le cadrage, enregistrer ; la carte change, pas le code.

**Acceptance Scenarios**:

1. **Given** une carte avec photo, **When** je touche ou clique la photo (« Modifier la photo »), **Then** le recadrage s'ouvre sur la photo d'origine avec son cadrage enregistré.
2. **Given** le téléphone et une carte active, **Then** la feuille « Modifier la photo » précise « Le code de vérification ne change pas. La carte déjà imprimée reste valable, avec l'ancienne photo. » ; l'écran ordinateur dit « Le code de vérification ne change pas. Une carte déjà imprimée reste valable, avec l'ancienne photo. ».
3. **Given** un cadrage modifié non enregistré sur ordinateur, **When** j'annule ou appuie sur Échap, **Then** « Ce cadrage n'est pas enregistré. L'abandonner ? » propose « Continuer » et « Abandonner ».
4. **Given** « Photo enregistrée » sur ordinateur, **When** je choisis « Annuler » dans les 8 secondes, **Then** la photo et le cadrage précédents reviennent (ou les initiales s'il n'y en avait pas).

---

### User Story 3 - Retirer la photo (Priority: P2)

Le trésorier retire une photo à la demande du membre.

**Why this priority**: le membre doit pouvoir retirer son image.

**Independent Test**: retirer la photo ; carte, liste et page de vérification n'affichent plus d'image.

**Acceptance Scenarios**:

1. **Given** l'ordinateur, **When** je clique « Retirer » sous la carte, **Then** les initiales reviennent, « Photo retirée : la carte affichera les initiales » s'affiche et je peux annuler pendant 8 secondes.
2. **Given** le téléphone, **When** je touche « Supprimer la photo », **Then** « Supprimer la photo ? » dit « La carte affichera les initiales {initiales} à la place. Vous pourrez ajouter une nouvelle photo à tout moment. », avec « Annuler » et « Supprimer ».
3. **Given** cette confirmation, **When** je choisis « Supprimer », **Then** la carte affiche les initiales et « Photo supprimée. Le code reste le même : téléchargez à nouveau la carte pour l'imprimer. ».

### Edge Cases

- Membre sans carte active (« À générer » ou « Révoquée ») : la photo se gère, sans les phrases sur la carte imprimée ni « téléchargez à nouveau ».
- Carte bloquée : pas d'aperçu, donc pas d'accès à la photo (SPEC 021.1).
- Membre « Ancien » : pas d'ajout ni de modification. L'anonymisation supprime la photo et son original.
- Petite photo ou fort zoom sur ordinateur : « Photo petite : à ce zoom, elle paraîtra floue sur le site. », sans bloquer.
- Photo de plus de 40 mégapixels ou zone trop petite : refusée avec la raison.
- « Annuler » après le délai, ou photo changée entre-temps par quelqu'un d'autre : refusé avec un message, la photo en place reste.
- Envoi interrompu : la photo précédente reste ; le message permet de réessayer.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Changer ou retirer la photo NE DOIT PAS changer le code de la carte ni son état.
- **FR-002**: La photo et son original DOIVENT rester dans l'espace privé, sans métadonnées (position, appareil) ; l'original n'est servi qu'aux trésoriers et administrateurs.
- **FR-003**: Les formats acceptés sont JPG, PNG et WebP, 5 Mo au plus, contrôlés sur le contenu du fichier ; la limite est annoncée sur les deux formats.
- **FR-004**: La photo affichée (carte, PDF, image, liste, vérification) DOIT être la zone 4:5 choisie.
- **FR-005**: Une photo remplacée ou retirée DOIT être effacée, original compris, une fois passé le délai d'annulation.
- **FR-006**: Ajout, modification et retrait DOIVENT être inscrits au journal.
- **FR-007**: Les deux formats DOIVENT fonctionner de 360 à 1920 px, au clavier et au lecteur d'écran ; zones tactiles de 44 px au moins.

### Key Entities

- **Photo du membre** : image d'origine privée, cadrage 4:5 choisi, image cadrée affichée.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Ajouter et cadrer une photo prend moins de 30 secondes au téléphone.
- **SC-002**: Après tout changement de photo, le code et le résultat de la vérification sont identiques.
- **SC-003**: 100 % des scénarios passent sur les deux formats ; 401 sans session et 403 Éditeur sur toute route ajoutée.

## Assumptions

- La planche `PhotoMembre` dessine aussi une fenêtre pour ordinateur ; `BO-PC-Cartes` ne l'ouvre pas, elle n'est pas réalisée.
- Les libellés restent en français (backoffice).
- Le consentement du membre à la diffusion de sa photo sur la page de vérification reste `[À CONFIRMER]` (point de vigilance de la SPEC 021).
