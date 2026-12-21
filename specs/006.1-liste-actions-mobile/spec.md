# Feature Specification: Liste des actions sur mobile (enfant de la SPEC 006)

**Feature Branch**: `006.1-liste-actions-mobile`

**Created**: 2026-12-21

**Status**: Implemented

**Input**: User description: "docs/specs-input/006.1-liste-actions-mobile/spec-input.md (SPEC 006.1 — Liste des actions sur mobile, enfant de la 006, priorité P1, dépend de la SPEC 006)"

**Spec parente** : SPEC 006 — Actions (`specs/006-actions/`). La SPEC 006 a livré la liste des actions (mobile et
desktop) sans planche mobile dédiée : la liste mobile reprenait la colonne de gauche de `BO-PC-Actions` (hypothèse de
la 006). La planche `BO-Mobile-Actions` existe désormais : la présente spec **aligne** la liste mobile sur elle, sans
retirer aucune exigence de la SPEC 006 (recherche, filtre par statut, ordre, mise en avant).

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble ; aucun
défilement horizontal de 360 à 1920 px.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Liste des actions par année scolaire | `BO-Mobile-Actions` (onglet « Actions » de la barre du bas) | `BO-PC-Actions` (colonne de gauche) |
| Éditeur ouvert depuis la liste (hors périmètre, rappel) | `BO-Mobile-Action` | `BO-PC-Actions` (panneau de droite) |

L'artifact de maquette n'a pas pu être lu directement le 2026-12-21 (lecture soumise à l'accord de l'utilisateur) : la
planche a été lue dans la copie de secours `docs/design/sources/BO-Mobile-Actions.dc.html` (copie du 2026-12-17). À
revérifier contre l'artifact au plan ou à la revue `verification-maquette`.

Ce que montre la planche mobile : en-tête blanc collé en haut avec le titre « Actions » et un bouton « Nouvelle » ;
sous le titre, un sélecteur d'année scolaire à segments avec le nombre d'actions (« 2025-2026 · 5 », « 2024-2025 · 3 ») ;
une carte unique contenant les actions de l'année, une par ligne : photo carrée de 64 px, titre, pastille de statut
(« Brouillon » / « Publié »), mention « AR incomplet » en orange, chevron ; sous la carte, l'aide « Le site affiche
les actions publiées de l'année choisie. Touchez une action pour la modifier. » ; barre d'onglets du bas avec
« Actions » actif.

## Clarifications

### Session 2026-12-21

Réponses prises par défaut (option recommandée, appuyée sur la SPEC 006, la planche ou la constitution) ;
réexaminables par le bureau.

- Q: Le compteur d'une année compte-t-il toutes les actions ou seulement les publiées ? → A: Toutes (brouillons
  compris) : la planche affiche « 2025-2026 · 5 » pour cinq lignes dont un brouillon.
- Q: Quels statuts la liste affiche-t-elle : les deux de la planche (« Brouillon », « Publié ») ou les trois de la
  SPEC 006 ? → A: Les trois : « Brouillon », « Publié », « Modifications non publiées » (SPEC 006 FR-004) ; la planche
  ne montre simplement aucun cas du troisième.
- Q: Recherche et filtre de statut, absents de la planche : les retire-t-on sur mobile ? → A: Non, conservés sur
  mobile comme sur ordinateur (SPEC 006 FR-005, constitution II), placés sous le sélecteur d'année ; l'écart est
  soumis à `verification-maquette`.
- Q: Comment le sélecteur d'année tient-il quand les années s'accumulent (2027-2028 et au-delà) ? → A: Tous les
  segments restent visibles et passent à la ligne (deux par ligne au plus ; mesuré à l'implémentation, le 2026-12-21 : « 2026-2027 · 12 » demande
  120 px par segment, que trois colonnes n'offrent ni à 360 px, ni à 390 px, ni dans la colonne desktop), sans défilement horizontal ni
  libellé tronqué ; pas de menu « années précédentes ».
- Q: La ligne « modifié par … le … » (SPEC 006 FR-005) reste-t-elle sur mobile, absente de la planche ? → A: Oui,
  conservée sous le statut, en petit ; écart soumis à `verification-maquette`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Retrouver une action au téléphone (Priority: P1)

Un éditeur ou un administrateur, au téléphone, touche l'onglet « Actions ». Il voit les actions de l'année scolaire en
cours, chacune avec sa photo, son titre, son statut et l'alerte de traduction ; il change d'année d'un geste, puis
touche une action pour la modifier ou « Nouvelle » pour en créer une.

**Why this priority**: c'est la porte d'entrée de toute mise à jour d'une action, contenu le plus souvent modifié, et
le bureau travaille surtout au téléphone.

**Independent Test**: avec deux actions dans l'année scolaire en cours (une publiée avec description AR vide, un
brouillon) et une dans l'année précédente, ouvrir le backoffice en 390 px ; toucher « Actions » ; vérifier les deux
actions, leurs statuts et la mention « AR incomplet » ; choisir l'année précédente ; ouvrir son action.

**Acceptance Scenarios**:

1. **Given** des actions dans l'année scolaire en cours, **When** je touche l'onglet « Actions », **Then** je vois les
   actions de l'année scolaire en cours, dans l'ordre du site, chacune avec sa photo, son titre, son statut
   (« Brouillon » ou « Publié ») et la mention « AR incomplet » si une traduction manque.
2. **Given** la liste ouverte, **Then** chaque année proposée affiche son nombre d'actions (« 2025-2026 · 5 ») et
   l'année affichée est signalée comme choisie.
3. **Given** la liste d'une année, **When** je choisis une autre année, **Then** la liste montre les actions de cette
   année, et seulement elles.
4. **Given** la liste, **When** je touche une action, **Then** l'éditeur de cette action s'ouvre (`BO-Mobile-Action`)
   à la place de la liste.
5. **Given** la liste, **When** je touche « Nouvelle », **Then** l'éditeur s'ouvre sur une nouvelle action vide.
6. **Given** l'éditeur ouvert depuis l'année 2024-2025, **When** je reviens à la liste, **Then** la liste montre
   toujours 2024-2025.
7. **Given** une action publiée dont la version de travail diffère, **Then** sa pastille indique « Modifications non
   publiées » (statut de la SPEC 006).

---

### User Story 2 - Même liste sur ordinateur (Priority: P1)

Sur ordinateur, la colonne de gauche de l'écran « Actions » montre la même liste, avec les mêmes informations, à côté
de l'éditeur.

**Why this priority**: constitution II, mobile et desktop à égalité : la liste n'est finie que dans les deux formats.

**Independent Test**: avec les mêmes données, ouvrir le backoffice en 1440 px ; la colonne de gauche montre les mêmes
années, compteurs, actions, statuts et alertes que sur mobile ; toucher une action l'ouvre dans le panneau de droite
sans quitter la liste.

**Acceptance Scenarios**:

1. **Given** l'écran « Actions » sur ordinateur, **Then** la colonne de gauche affiche les mêmes années, compteurs,
   actions, statuts et mentions « AR incomplet » que la liste mobile.
2. **Given** la liste sur ordinateur, **When** je clique une action ou « Nouvelle », **Then** l'éditeur s'ouvre dans
   le panneau de droite et l'action ouverte est mise en évidence dans la liste.

---

### Edge Cases

- **Aucune action dans l'année choisie** : la liste affiche « Aucune action pour cette année. » et le bouton
  « Nouvelle » reste disponible ; l'année en cours est proposée même vide.
- **Aucune action du tout** : la liste de l'année en cours est vide avec le même message ; rien n'est inventé.
- **Action sans photo** : un emplacement neutre de même taille remplace la photo (pas d'image cassée).
- **Titre long** : il passe à la ligne, sans défilement horizontal de 360 à 1920 px ni texte coupé sans moyen de le
  lire.
- **Action mise en avant** : la pastille « Mise en avant » de la SPEC 006 reste affichée à côté du statut.
- **Recherche ou filtre de statut actif (SPEC 006)** : le compteur d'une année reste le nombre total d'actions de
  l'année ; si rien ne correspond : « Aucune action ne correspond. ».
- **Chargement impossible** (réseau coupé) : un message d'erreur s'affiche à la place de la liste, sans liste
  inventée ; revenir sur l'onglet relance le chargement.
- **Rôle sans accès aux actions** (trésorier) : l'onglet « Actions » n'est pas proposé et l'adresse de la liste est
  refusée (règles de la SPEC 006 et de la coque 016).
- **Plus de deux années scolaires** (dès 2026-2027 : trois années existent déjà) : les segments passent à la ligne,
  deux par ligne ; tous restent
  lisibles et touchables, sans défilement horizontal.
- **Changement d'année scolaire au 1er septembre** : l'année proposée par défaut suit la bascule de la SPEC 006
  (le 1er septembre 2026, 2026-2027 devient l'année en cours).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** : La liste DOIT montrer, pour chaque action, la photo, le titre, le statut et l'alerte de traduction
  (« AR incomplet ») ; la complétude AR suit la règle de la SPEC 006 (FR-011).
- **FR-002** : À l'ouverture, la liste DOIT afficher l'année scolaire en cours (bascule au 1er septembre, SPEC 006
  FR-010) ; les années proposées vont de 2024-2025 à l'année en cours, la plus récente d'abord, chacune avec son
  nombre total d'actions (brouillons compris). Les segments d'année passent à la ligne (deux par ligne au plus, libellé toujours sur une
  seule ligne) plutôt que d'être tronqués ou de défiler.
- **FR-003** : Choisir une année DOIT afficher les actions de cette année, et seulement elles, dans l'ordre défini
  pour le site.
- **FR-004** : Toucher une action DOIT ouvrir son éditeur ; toucher « Nouvelle » DOIT ouvrir l'éditeur d'une nouvelle
  action. Au téléphone, l'éditeur remplace la liste ; sur ordinateur, il s'ouvre à côté.
- **FR-005** : Au retour de l'éditeur, la liste DOIT conserver l'année choisie.
- **FR-006** : La liste mobile DOIT suivre la planche `BO-Mobile-Actions` : en-tête avec titre « Actions » et bouton
  « Nouvelle », sélecteur d'année à segments avec compteur, lignes d'action dans une carte (photo, titre, statut,
  alerte AR, chevron), aide « Le site affiche les actions publiées de l'année choisie. Touchez une action pour la
  modifier. », complétée par la consigne d'ordre de la SPEC 006 (« … les flèches pour changer son ordre. ») quand
  la liste est réordonnable (ni filtre actif, ni action unique).
- **FR-007** : La liste DOIT conserver les fonctions de la SPEC 006 absentes de la planche : recherche sur le titre
  et filtre par statut (sous le sélecteur d'année), statut « Modifications non publiées », pastille « Mise en
  avant », ligne « modifié par … le … », réordonnancement par boutons « Monter » / « Descendre » au téléphone et au
  clavier.
- **FR-008** : Chaque ligne d'action et chaque commande DOIT offrir une zone tactile d'au moins 44 × 44 px, être
  atteignable au clavier, et le nom accessible d'une ligne DOIT contenir le titre, le statut et l'alerte AR ;
  l'année choisie DOIT être annoncée comme sélectionnée.
- **FR-009** : La liste DOIT être lisible de 360 à 1920 px sans défilement horizontal ; à partir de 1024 px, elle
  s'affiche dans la colonne de gauche de l'écran « Actions » (`BO-PC-Actions`) avec les mêmes informations.
- **FR-010** : Seuls les éditeurs et administrateurs DOIVENT voir la liste ; une demande non connectée ou d'un autre
  rôle DOIT être refusée (règles inchangées de la SPEC 006).

### Key Entities *(include if feature involves data)*

- **Action** (SPEC 006) : photo, titre FR, statut, complétude AR, mise en avant, ordre, année scolaire. Aucune donnée
  nouvelle.
- **Année scolaire** (SPEC 006) : valeur dérivée (« 2025-2026 ») et nombre d'actions de l'année.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** : Au téléphone, un éditeur ouvre une action d'une année précédente en 3 touchers au plus depuis
  n'importe quel écran du backoffice (onglet « Actions », année, action).
- **SC-002** : 100 % des actions dont une traduction AR manque portent la mention « AR incomplet » dans la liste,
  sur mobile comme sur ordinateur (test E2E dans les deux formats).
- **SC-003** : Les compteurs d'année correspondent à 100 % au nombre d'actions réellement enregistrées par année.
- **SC-004** : Aucun défilement horizontal de la liste de 360 à 1920 px ; score d’accessibilité automatisé ≥ 95 sur
  l'écran « Actions », en mobile et en desktop.
- **SC-005** : Les tests E2E des scénarios de l'US1 et de l'US2 passent en format mobile ET desktop.

## Assumptions

- Les SPEC 006 (actions, liste, éditeur, années scolaires, complétude AR), 016/017 (coque mobile et desktop, barre
  d'onglets) sont livrées ; une grande partie de cette liste existe déjà : la spec en garantit le comportement et
  l'aligne sur la planche mobile. Aucune donnée ni aucune route nouvelle n'est prévue.
- **Fonctions de la 006 absentes de la planche** (recherche, filtre de statut, consigne d'ordre, boutons Monter /
  Descendre, pastille « Mise en avant », ligne « modifié par ») : conservées, car exigées par la SPEC 006 ; recherche
  et filtre sous le sélecteur d'année (Clarifications) ; l'écart est signalé à `verification-maquette`.
- **Libellé du bouton** : « Nouvelle » sur mobile comme sur ordinateur, comme sur la planche (le code actuel affiche
  « Nouvelle action » au téléphone).
- **Photo** : la planche montre une vignette carrée de 64 px sur mobile ; la colonne desktop garde sa vignette de la
  planche `BO-PC-Actions`.
- **Titre affiché** : le titre FR (l'interface du backoffice est en français ; le titre FR est obligatoire).
- **Année en cours vide** : proposée quand même, pour permettre de créer la première action de l'année.
- Les contenus de la planche (titres, photos, compteurs) sont des exemples ; aucune action n'est préchargée.
