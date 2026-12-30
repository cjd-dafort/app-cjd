# Feature Specification: Vues PC — messages

**Feature Branch**: `034-vues-messages`

**Created**: 2026-12-30

**Status**: Draft

**Input**: `docs/specs-input/034-vues-messages/spec-input.md`, qui regroupe les vues 009.1 « Messages » et 009.2
« Détail d'un message ». Leurs `spec-input.md` font partie de cette spec : textes et messages y sont repris tels quels
et ne sont pas recopiés ici.

**Specs parentes** : SPEC 009 (contact et messagerie), 011.2 (listes sur ordinateur), 011.3 (saisie, annulation).

## Maquettes de référence *(mandatory for UI features)*

Artifact de maquette, version `1798353991-c599`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Messages | `BO-Mobile-Messages` (inchangée) | `BO-PC-Messages` (liste) |
| Détail d'un message | `BO-Mobile-Message` (inchangée) | `BO-PC-Messages` (fiche) |

Le lot porte sur l'ordinateur (à partir de 1024 px). Au téléphone, rien ne change et rien ne doit régresser (export
CSV, filtres « Tous / Non lus / Traités », confirmation avant suppression). Aucun défilement horizontal de 360 à
1920 px.

## Clarifications

### Session 2026-12-30

Réponses prises d'après la carte Trello, les entrées du lot et la maquette (déroulé autonome) ; réexaminables.

- Q: Les ajouts au téléphone listés dans les entrées (onglet « À traiter », export Excel et PDF) sont-ils dans le lot ?
  → A: Non, hors lot, comme l'indique la carte ; à traiter après dessin.
- Q: La SPEC 009 (FR-011) demande une confirmation avant suppression ; la vue 009.2 supprime sans confirmation, avec
  « Annuler ». → A: Sur ordinateur, la vue et la planche, plus récentes, font foi : pas de confirmation, annulation
  8 secondes. Le téléphone garde sa confirmation. La suppression reste réservée aux administrateurs.
- Q: Que devient un message supprimé pendant le délai d'annulation ? → A: Il disparaît aussitôt de la liste, des
  nombres, de la recherche et des exports, et peut être restauré par un administrateur ; il est ensuite effacé
  définitivement, sans trace de son contenu.
- Q: Que compte la pastille du menu ? → A: Les messages « Non lu », comme aujourd'hui : elle baisse à l'ouverture.
- Q: « Précision (facultatif) » dans la confirmation commune (entrées du lot). → A: Sans objet ici : aucune action
  sur un message n'ouvre de confirmation sur ordinateur, et la planche ne demande aucun motif.
- Q: Que contient l'export ? → A: Selon la SPEC 011.2 : Excel et PDF des lignes sélectionnées, sinon de tout le
  résultat filtré, avec nom, profil, contact, langue, texte complet, date de réception et statut. Jamais la note
  interne.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Parcourir et trier les messages (Priority: P1) — vue 009.1

**Why this priority**: écran d'entrée du domaine ; la fiche en part.

**Independent Test**: envoyer un message depuis le site ; il arrive en tête du tableau, « Non lu ».

**Acceptance Scenarios**:

1. **Given** l'écran « Messages », **Then** le sous-titre est « Reçus par le formulaire de contact du site · copie
   envoyée à {adresse des paramètres} » et le tableau a les colonnes « De », « Profil », « Message », « Reçu »,
   « Statut », du plus récent au plus ancien ; un message non lu est en gras.
2. **Given** les onglets « Tous », « Non lus », « À traiter », « Traités », **When** j'en choisis un, **Then** le
   tableau se restreint ; chaque onglet porte son nombre, recherche et filtres compris.
3. **Given** les filtres « Profil » (six profils, dont « Institution publique ») et « Langue », **When** je choisis une
   valeur, **Then** le tableau se restreint et « Effacer » revient à la liste complète.
4. **Given** la recherche « Nom ou mot », **When** je saisis un mot, **Then** elle porte sur le nom, le texte et le
   profil, sans tenir compte des accents ; sans résultat, « Aucun résultat pour ces filtres » propose de les effacer.
5. **Given** la liste, **When** je clique sur un message, **Then** sa fiche s'ouvre à droite et la colonne « Profil »
   est masquée.
6. **Given** aucun message reçu, **Then** la liste l'explique, sans donnée inventée.

### User Story 2 - Traiter un message dans la fiche (Priority: P1) — vue 009.2

**Independent Test**: répondre sur WhatsApp, noter, marquer comme traité, annuler.

**Acceptance Scenarios**:

1. **Given** un message « Non lu », **When** je l'ouvre, **Then** il passe « À traiter » et la pastille du menu baisse.
2. **Given** la fiche, **Then** elle montre nom, profil et date, statut et « Supprimer », texte complet, « Contact »,
   « Langue du site », les moyens de réponse qui correspondent au contact laissé, la note interne, et en bas « Marquer
   comme traité » ou « Remettre à traiter ».
3. **When** je réponds, **Then** WhatsApp ou la messagerie s'ouvre, « Réponse prête dans … : à vous de l'envoyer »
   s'affiche et le statut ne change pas.
4. **When** je marque traité, remets à traiter ou enregistre la note, **Then** le message de la vue 009.2 s'affiche
   avec « Annuler » pendant 8 secondes, et « Annuler » rétablit l'état d'avant.
5. **Given** une note non enregistrée, **When** je change de message ou ferme la fiche, **Then** « Des modifications ne
   sont pas enregistrées. » propose « Continuer » ou « Abandonner ».
6. **Given** un administrateur, **When** il clique « Supprimer », **Then** le message disparaît sans confirmation,
   « Message supprimé » permet d'annuler pendant 8 secondes ; un éditeur n'a pas ce bouton et le serveur le refuse.
7. **Given** la fiche ouverte, **Then** « Ligne précédente » et « Ligne suivante » parcourent les messages, et Échap
   ferme la fiche.

### User Story 3 - Agir sur plusieurs messages (Priority: P2) — vue 009.1

**Independent Test**: cocher deux messages, les marquer traités, annuler.

**Acceptance Scenarios**:

1. **Given** des messages cochés, **When** je clique « Marquer traités », **Then** « {n} messages traités » s'affiche,
   annulable 8 secondes ; l'annulation rend à chacun son statut.
2. **Given** un administrateur et des messages cochés, **When** il clique « Supprimer », **Then** « {n} messages
   supprimés » s'affiche, annulable 8 secondes.
3. **Given** un éditeur, **Then** la sélection ne propose pas « Supprimer » et le serveur le refuse.

### User Story 4 - Exporter les messages (Priority: P2) — vue 009.1

**Independent Test**: exporter en Excel la recherche en cours et ouvrir le fichier avec de l'arabe.

**Acceptance Scenarios**:

1. **Given** un administrateur, **When** il clique « Exporter », **Then** il choisit « Excel (.xlsx) » ou « PDF à
   imprimer » ; le fichier contient la sélection, sinon tout le résultat filtré, sans la note interne.
2. **Given** un éditeur, **Then** « Exporter » est absent et le serveur refuse l'export.
3. **Given** un export, **Then** le journal d'activité garde l'auteur, le format et le nombre de lignes, sans les
   données ni le texte recherché.

### Edge Cases

- Message supprimé ou purgé ailleurs pendant sa lecture : « Ce message n'existe plus. » et retour à la liste.
- Annulation après le délai, ou d'un message déjà effacé : refusée, et le dit.
- Action groupée sur des messages disparus entre-temps : les autres sont traités, le nombre annoncé est le nombre réel.
- Copie e-mail non envoyée ou adresse de réception absente : les avertissements existants restent (SPEC 009, FR-017).
- Nom ou texte en arabe : affiché dans son sens de lecture, dans le tableau, la fiche et les fichiers exportés.
- Texte long : tronqué dans le tableau, complet dans la fiche, qui défile seule.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Les deux vues DOIVENT reprendre sur ordinateur les textes, actions et états de leur planche et de leur
  `spec-input.md`, dont les exigences sont citées `SPEC-009.x/FR-xxx`.
- **FR-002**: La liste DOIT suivre la SPEC 011.2, la saisie et l'annulation la SPEC 011.3, sans redéfinir ces règles.
- **FR-003**: Les statuts affichés DOIVENT être « Non lu », « À traiter » et « Traité » sur ordinateur.
- **FR-004**: Le tri, les onglets, les filtres, la recherche et la pagination DOIVENT porter sur tout le résultat.
- **FR-005**: La suppression et l'export DOIVENT rester réservés aux administrateurs (interface et serveur) ; le
  trésorier n'a aucun accès aux messages.
- **FR-006**: Un message supprimé NE DOIT PLUS apparaître nulle part, DOIT pouvoir être restauré pendant le délai
  d'annulation, puis DOIT être effacé définitivement dans les 24 heures.
- **FR-007**: Chaque changement de statut, note, suppression, restauration et export DOIT être inscrit au journal, sans
  recopier le contenu ni l'expéditeur.
- **FR-008**: La réponse NE DOIT PAS changer le statut d'un message.

### Key Entities *(include if feature involves data)*

- **Message** : ajoute l'état « supprimé, en attente d'effacement » (date et auteur). Le reste est inchangé.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Les deux vues sont conformes à la planche à 1440 px, sans écart de texte ni d'action.
- **SC-002**: Traiter cinq messages d'un coup prend moins de 10 secondes.
- **SC-003**: 100 % des scénarios d'acceptation sont couverts par un test.
- **SC-004**: Aucune régression au téléphone (390 px) et aucun défilement horizontal de 360 à 1920 px.
- **SC-005**: Tout le parcours est réalisable au clavier seul.

## Assumptions

- Les messages d'erreur, de chargement et de conflit gardent le comportement existant.
- Les noms, messages et l'adresse de la planche sont des exemples ; rien n'en est recopié comme contenu.
- Annuler « Remettre à traiter » rétablit le statut « Traité », attribué à la personne qui annule, à l'heure de
  l'annulation.
- « Traité par » reste affiché dans la fiche quand il est connu (SPEC 009, FR-004).
