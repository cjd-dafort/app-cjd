# Feature Specification: Vues PC — contenu du site

**Feature Branch**: `032-vues-contenu-site`

**Created**: 2026-12-29

**Status**: Draft

**Input**: `docs/specs-input/032-vues-contenu-site/spec-input.md`, qui regroupe les vues 004.2 « Page d'accueil », 004.3
« Recadrer la photo d'accueil », 005.1 « Constat et résultats », 006.1 « Actions », 006.2 « Historique d'une action »,
006.4 « Recadrer la photo d'une action ou d'une actualité » et 010.3 « Actualités ». Leurs `spec-input.md` font partie de
cette spec : textes, messages et exigences y sont repris tels quels et ne sont pas recopiés ici.

**Specs parentes** : SPEC 004, 005, 006, 010, SPEC 003.1 (recadrage), 011.2 (listes sur ordinateur), 011.3 (saisie,
confirmations, annulation).

## Maquettes de référence *(mandatory for UI features)*

Artifact de maquette, version `1798353991-c599`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Page d'accueil | `BO-Mobile-Page` (inchangée) | `BO-PC-Page` |
| Recadrer la photo d'accueil | `BO-Mobile-Recadrage` (inchangée) | `BO-PC-Page-Recadrage` |
| Constat et résultats | `BO-Mobile-Constat` (inchangée) | `BO-PC-Constat` |
| Actions | `BO-Mobile-Actions` (inchangée) | `BO-PC-Actions` |
| Historique d'une action | `BO-Mobile-Action-Historique` (inchangée) | `BO-PC-Action-Historique` |
| Recadrer une action / une actualité | `BO-Mobile-Action-Recadrage`, `BO-Mobile-Recadrage` (inchangées) | `BO-PC-Action-Recadrage` |
| Actualités | `BO-Mobile-Actualites` (inchangée) | `BO-PC-Actualites` |

Le lot porte sur l'ordinateur (à partir de 1024 px). Au téléphone, rien ne change d'aspect et rien ne doit régresser.
Aucun défilement horizontal de 360 à 1920 px ; de 1180 × 760 à 1920 × 1080, chaque page tient dans l'écran.

## Clarifications

### Session 2026-12-29

Réponses prises d'après la carte Trello, les entrées du lot, la spec fonctionnelle et la maquette (déroulé autonome) ;
réexaminables.

- Q: Les ajouts au téléphone listés par les vues sont-ils dans le lot ? → A: Non (plan approuvé par le responsable) ; à
  traiter après dessin. Écart à la constitution II à consigner dans `plan.md`.
- Q: Qui modifie la page d'accueil et le constat ? Les SPEC 004 et 005 disent l'administrateur seul. → A:
  L'administrateur **et l'éditeur** (vues 004.2 et 005.1 ; point ouvert n° 36 de la spec fonctionnelle). Le trésorier et
  le visiteur restent refusés. Cela élargit un droit d'accès : à signaler dans la revue.
- Q: Combien de résultats au constat ? La SPEC 005 livrée en permet 8. → A: 4 (point n° 34, vue 005.1). Une version
  existante qui en compte davantage reste affichée telle quelle sur le site ; elle doit être ramenée à 4 avant d'être
  enregistrée à nouveau. Rien n'est supprimé automatiquement.
- Q: Un nombre d'admis « à confirmer » bloque-t-il la publication ? La SPEC 005 demande une confirmation. → A: La
  publication est bloquée (vue 005.1) ; l'enregistrement reste possible.
- Q: Le « texte d'explication » du constat, absent de la planche, reste-t-il ? → A: Oui (SPEC 005, présent sur le site).
- Q: Nombre d'admis supérieur au total (non dessiné) ? → A: Règle existante : refus à l'enregistrement, « Le nombre
  d'admis ne peut pas dépasser le total » sous le champ.
- Q: Ratios des recadrages ? → A: Ceux des vues : accueil 1,35:1 ; action à la une 16:9, sinon 12:7 ; actualité 12:7. Ils
  remplacent le 3:2 des specs parentes. Les photos déjà cadrées restent affichées sans nouvelle saisie.
- Q: Date d'une actualité programmée dans la liste (non dessiné) ? → A: La date et l'heure de programmation dans la
  colonne « Date ».
- Q: Quelles conditions pour publier depuis les listes ? → A: Les mêmes que dans l'éditeur de l'élément, inchangées.

## User Scenarios & Testing *(mandatory)*

Chaque scénario d'acceptation du `spec-input.md` d'une vue est repris et couvert par un test. Ci-dessous, une histoire par
vue avec ses scénarios essentiels.

### User Story 1 - Modifier la page d'accueil (Priority: P1) — vue 004.2

**Independent Test**: changer le titre, voir l'aperçu changer, publier, voir le site.

**Acceptance Scenarios**:

1. **Given** la vue, **When** je saisis, **Then** « Aperçu en direct » suit dans la langue choisie, le mot en valeur en or.
2. **When** j'enregistre, **Then** le site ne change pas ; **When** je publie, **Then** il change en français et en arabe.
3. **Given** le mot en or absent du titre ou plus de 220 caractères, **Then** « Publier » est grisé avec sa raison, et le
   serveur refuse aussi la publication si l'autre langue est en défaut.
4. **When** je clique « Recadrer », **Then** l'écran de recadrage s'ouvre et ma saisie est gardée.
5. **Given** un éditeur, **Then** il peut consulter, enregistrer, prévisualiser et publier.

### User Story 2 - Modifier le constat et les résultats (Priority: P1) — vue 005.1

**Independent Test**: remplacer un nombre à confirmer, publier, le voir sur le site.

**Acceptance Scenarios**:

1. **Given** un nombre d'admis vide ou entre crochets, **Then** son champ est orange, la pastille « n chiffre à confirmer »
   s'affiche, « Publier » est grisé et « Enregistrer » reste possible.
2. **When** je saisis un nombre, **Then** la pastille disparaît et « Publier » se débloque.
3. **When** je fais glisser une ligne, utilise les flèches sur sa poignée ou « Monter » / « Descendre », **Then** l'aperçu
   suit.
4. **Given** 2 chiffres ou 4 résultats, **Then** le bouton d'ajout correspondant disparaît et le serveur refuse au-delà.

### User Story 3 - Gérer la liste des actions (Priority: P1) — vue 006.1

**Independent Test**: mettre une action à la une, la dépublier ; le site suit.

**Acceptance Scenarios**:

1. **Given** la liste, **Then** elle a un onglet par année ayant des actions puis « Toutes », les filtres « Statut » et
   « Version arabe » et la recherche « Titre ou lieu » ; la fiche s'ouvre à droite.
2. **When** j'active « Mettre en avant », **Then** l'action passe en tête de son année, l'ancienne redevient normale, avec
   annulation 8 secondes.
3. **Given** l'action à la une, **Then** ni poignée ni « Monter » / « Descendre ».
4. **When** je fais glisser une ligne ou utilise les flèches sur sa poignée, **Then** l'ordre du site change dans la même
   année, avec « Ordre mis à jour sur le site » annulable.
5. **When** je publie une action incomplète, **Then** l'éditeur s'ouvre avec « À compléter avant de publier : textes en
   français et photo ».
6. **When** un administrateur clique « Supprimer », **Then** la fiche demande confirmation avec le texte de la vue ; un
   éditeur n'a pas ce bouton et le serveur le refuse.

### User Story 4 - Consulter et restaurer une version (Priority: P2) — vue 006.2

**Independent Test**: restaurer une ancienne version ; le site ne change pas avant « Publier ».

**Acceptance Scenarios**:

1. **Given** « Historique de l'action », **Then** les versions sont à gauche, le détail de la version choisie à droite,
   avec fil d'Ariane et « Retour à l'édition ».
2. **When** je clique « Restaurer cette version » et confirme, **Then** elle est recopiée dans la version de travail, avec
   « Version restaurée dans la version de travail » annulable 8 secondes ; aucune version n'est effacée.
3. **Given** la version de travail ou la version en ligne, **Then** « Restaurer » n'est pas proposé.

### User Story 5 - Gérer la liste des actualités (Priority: P2) — vue 010.3

**Independent Test**: ouvrir une actualité publiée, copier son lien, la dépublier.

**Acceptance Scenarios**:

1. **Given** la liste, **Then** elle a les onglets « Toutes », « Publiées », « Programmées », « Brouillons », le filtre
   « Version arabe », la recherche « Titre ou résumé », la plus récente en premier, « [Sans titre] » si vide.
2. **When** je clique « Partager », **Then** le lien public est copié (« Lien de partage copié »).
3. **When** je publie une actualité incomplète, **Then** l'éditeur s'ouvre avec le message.
4. **When** je dépublie, **Then** elle quitte le site et sa page répond 404, avec annulation 8 secondes.
5. **Given** des actualités cochées, **When** je clique « Repasser en brouillon », **Then** elles quittent le site.

### User Story 6 - Recadrer la photo d'accueil (Priority: P2) — vue 004.3

**Independent Test**: zoomer, déplacer, basculer en arabe, valider ; la page d'accueil reprend ce cadrage.

**Acceptance Scenarios**:

1. **When** je déplace (glisser ou flèches gauche, haut, bas, droite) ou zoome, **Then** les aperçus suivent.
2. **When** je valide, **Then** je reviens à l'édition avec « Cadrage prêt : publiez la page pour le mettre en ligne » ; le
   site ne change qu'après « Publier ».

### User Story 7 - Recadrer la photo d'une action ou d'une actualité (Priority: P2) — vue 006.4

**Independent Test**: cadrer une action à la une ; la carte et le grand format du site reprennent le cadrage.

**Acceptance Scenarios**:

1. **When** je déplace la photo, **Then** les aperçus suivent, avec les textes en cours de saisie.
2. **When** je valide, **Then** je reviens à l'éditeur avec « Cadrage prêt : enregistrez pour le garder » ; le site change
   après publication.

### Edge Cases

- Modification simultanée : le refus et le message existants sont conservés ; une annulation sur un élément modifié depuis
  est refusée et le dit.
- Ordre changé sur une liste modifiée ailleurs : refusé, la liste est relue.
- La poignée d'ordre disparaît quand la liste est filtrée, triée autrement ou sur « Toutes ».
- Liste vide ou recherche sans résultat : état vide existant, avec effacement des filtres ; rien n'est inventé.
- Quitter une saisie non enregistrée : confirmation de la SPEC 011.3.
- Version arabe incomplète : avertissement sans blocage (règle existante).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Chaque vue DOIT reprendre les textes, actions et états de sa planche PC et de son `spec-input.md`, dont les
  exigences sont citées `SPEC-NNN.x/FR-xxx`.
- **FR-002**: Les listes DOIVENT suivre la SPEC 011.2, la saisie et les confirmations la SPEC 011.3, le recadrage la
  SPEC 003.1, sans redéfinir ces règles.
- **FR-003**: Sur une règle métier, la spec parente fait foi, sauf les points tranchés dans « Clarifications » ; sur
  l'écran, la maquette fait foi.
- **FR-004**: La page d'accueil et le constat DOIVENT être accessibles aux administrateurs et aux éditeurs (interface,
  API, lien d'aperçu, menu) ; le trésorier et le visiteur DOIVENT être refusés.
- **FR-005**: Le constat DOIT accepter au plus 4 résultats et 2 chiffres de départ, et NE DOIT PAS être publié tant qu'un
  nombre d'admis est à confirmer (interface et API).
- **FR-006**: La publication de la page d'accueil DOIT être refusée par le serveur si le mot en or manque dans le titre ou
  si l'introduction dépasse 220 caractères, dans l'une ou l'autre langue.
- **FR-007**: Tout ordre modifiable DOIT pouvoir changer sans glisser (clavier ou boutons).
- **FR-008**: Le recadrage DOIT conserver l'original ; les ratios sont ceux des « Clarifications ».
- **FR-009**: Chaque enregistrement, publication, changement d'ordre, restauration et suppression DOIT rester inscrit au
  journal.

### Key Entities *(include if feature involves data)*

Aucune entité nouvelle : accroche, constat (résultats limités à 4), action et ses versions, actualité, cadrage d'une photo.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Les sept vues sont conformes à leurs planches à 1440 px, sans écart de texte ni d'action.
- **SC-002**: 100 % des scénarios d'acceptation des sept vues sont couverts par un test.
- **SC-003**: Aucune régression au téléphone (390 px) et aucun défilement horizontal de 360 à 1920 px.
- **SC-004**: Toutes les actions des sept vues sont réalisables au clavier seul.
- **SC-005**: Un trésorier ou un visiteur n'obtient aucune donnée de ces écrans (0 cas sur les tests).

## Assumptions

- Une partie des vues est déjà livrée : le plan compare le code à chaque planche et ne traite que les écarts.
- Les états non dessinés (chargement, échec, conflit) gardent le comportement existant.
- Les noms, chiffres et textes de la maquette sont des exemples ; rien n'en est recopié comme contenu.
- L'interface d'administration reste en français ; l'arabe n'y concerne que les valeurs saisies et les aperçus.
