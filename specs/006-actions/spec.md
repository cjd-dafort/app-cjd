# Feature Specification: Actions

**Feature Branch**: `006-actions`

**Created**: 2026-10-11

**Status**: Draft

**Input**: User description: "docs/specs-input/006-actions/spec-input.md (SPEC 006 — priorité P1, dépend des SPEC 001 et 003)"

## Maquettes de référence

Les deux versions ont la même priorité (constitution, principe II). Source primaire : artifact de maquettes, planches `project/<nom>.dc.html`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Liste des actions | *(pas de planche dédiée — voir Hypothèses)* | `BO-PC-Actions` (colonne de gauche) |
| Édition d'une action | `BO-Mobile-Action` | `BO-PC-Actions` (panneau de droite) |
| Actions sur le site (FR / AR) | `Main`, `Mobile-AR` (section `#actions`) | `Desktop`, `Desktop-AR` (section `#actions`) |

## Clarifications

### Session 2026-10-11

Réponses prises par défaut (option recommandée, appuyée sur la spec fonctionnelle, la maquette ou les SPEC 004/005) ; réexaminables par le bureau.

- Q: Date de bascule de l'année scolaire — 1er septembre ou 1er octobre ? → A: 1er septembre (point ouvert n° 7 de la spec fonctionnelle, valeur par défaut retenue).
- Q: Nombre maximal de résultats chiffrés : 4 (spec) ou 3 (maquette mobile « 3 maximum ») ? → A: 4, comme FR-002 de la spec fonctionnelle ; le libellé de la maquette est un écart à corriger.
- Q: Le réordonnancement passe-t-il par le cycle Enregistrer / Publier ? → A: Non : l'ordre est un réglage de liste appliqué directement au site (FR-009), comme l'indique la maquette (« Glissez les actions pour changer leur ordre sur le site »). La mise en avant, réglée dans le formulaire, suit au contraire le cycle : elle prend effet à la publication de l'action.
- Q: Un éditeur peut-il supprimer un brouillon jamais publié qu'il a créé ? → A: Non : seule la règle de la spec s'applique (suppression réservée aux administrateurs) ; l'éditeur laisse le brouillon, qui n'est jamais visible sur le site.
- Q: Combien d'actions au plus par année ? → A: Pas de limite métier ; l'affichage est prévu pour une vingtaine d'actions par année sans pagination.

> **Amendée par la SPEC 006.3** : 3 chiffres au plus, en texte libre (au lieu de 4 « admis / total ») ; mention courte et
> chiffres affichés ensemble ; arabe facultatif pour publier (l'action est alors absente du site arabe) ; description
> française exigée ; mise à la une appliquée directement depuis la fiche.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Créer et publier une action au téléphone (Priority: P1)

Un éditeur ou un administrateur crée une action (photo, date, année scolaire, lieu, titre, description, mention courte) en français et en arabe, l'enregistre, la prévisualise puis la publie, au téléphone comme sur ordinateur.

**Why this priority**: c'est le contenu le plus souvent mis à jour, après chaque activité du club.

**Independent Test**: créer « Journée d'orientation », ajouter une photo, les titres FR/AR, publier ; elle apparaît dans l'onglet 2025-2026 de la section « Actions » du site.

**Acceptance Scenarios**:

1. **Given** la liste des actions, **When** je touche « Nouvelle action », **Then** un formulaire s'ouvre avec : photo, date, année scolaire, lieu, titre, description, mention courte, résultats chiffrés ; les textes sont en onglets FR / AR au téléphone et en colonnes FR / AR côte à côte sur ordinateur.
2. **Given** un formulaire sans titre FR, **When** j'enregistre, **Then** l'erreur « Le titre est obligatoire » s'affiche sur le champ et rien n'est enregistré.
3. **Given** une action complète, **When** je publie, **Then** elle apparaît sur le site dans l'onglet de son année scolaire, à sa place dans l'ordre, dans la minute.
4. **Given** une action enregistrée, **When** je clique « Aperçu », **Then** la page d'accueil s'ouvre sur la section « Actions » avec la version de travail de cette action, sous un bandeau « Aperçu — non publié ».
5. **Given** une action publiée puis modifiée et enregistrée, **When** un visiteur ouvre le site, **Then** il voit la version publiée ; l'écran d'édition affiche « Modifications non publiées ».
6. **Given** une date saisie, **When** j'ouvre le champ « Année scolaire », **Then** il est prérempli avec l'année scolaire de cette date ; je peux le changer.

---

### User Story 2 - Ordonner et mettre en avant (Priority: P2)

L'éditeur choisit l'ordre des actions dans une année et met une action en avant.

**Why this priority**: l'ordre raconte l'année ; la mise en avant valorise l'action la plus marquante.

**Independent Test**: dans 2025-2026, faire passer la 3ᵉ action en 1ʳᵉ position, publier l'ordre ; le site suit.

**Acceptance Scenarios**:

1. **Given** une action publiée, **When** j'active « Mettre en avant », **Then** sur le site elle s'affiche en premier dans son année, en grand format.
2. **Given** une autre action déjà mise en avant dans la même année, **When** je publie une seconde action mise en avant, **Then** la première perd la mise en avant (une seule par année) et un message me l'indique.
3. **Given** plusieurs actions dans une année, **When** je les réordonne (glisser-déposer sur ordinateur, boutons « Monter » / « Descendre » au téléphone et au clavier), **Then** le site suit le nouvel ordre, l'action mise en avant restant en tête.

---

### User Story 3 - Résultats chiffrés d'une action (Priority: P2)

L'éditeur ajoute jusqu'à 4 résultats (« 11 admis sur 34 ») avec leur libellé FR/AR.

**Why this priority**: les chiffres prouvent l'effet de l'action.

**Independent Test**: ajouter « 11 / 34 — admis au bac » à une action, publier ; la carte du site affiche le résultat.

**Acceptance Scenarios**:

1. **Given** une action, **When** j'ajoute un résultat (admis, total, libellé FR/AR) et publie, **Then** il s'affiche sur la carte de l'action.
2. **Given** une action sans résultat, **When** elle est affichée sur le site, **Then** la mention courte s'affiche à la place ; sans mention courte non plus, la carte n'affiche aucun des deux.
3. **Given** un nombre d'admis supérieur au total, **When** j'enregistre, **Then** l'erreur « Le nombre d'admis ne peut pas dépasser le total » s'affiche sur le champ.
4. **Given** 4 résultats, **When** j'essaie d'en ajouter un cinquième, **Then** le bouton d'ajout est désactivé avec le message « 4 maximum ».

---

### User Story 4 - Suivre les traductions (Priority: P1)

L'éditeur voit d'un coup d'œil quelles actions ont une version arabe incomplète.

**Why this priority**: bilinguisme à égalité (constitution) ; une action sans arabe dégrade le site AR.

**Independent Test**: laisser la description AR vide ; la liste affiche « AR incomplet », l'onglet AR « 3 / 4 champs ».

**Acceptance Scenarios**:

1. **Given** une action dont la description AR est vide alors que la FR est remplie, **Then** la liste affiche la pastille « AR incomplet », l'onglet (mobile) ou l'en-tête de colonne (desktop) arabe affiche « 3 / 4 champs » et le champ vide est signalé en orange avec un message.
2. **Given** tous les champs AR remplis pour chaque champ FR rempli, **Then** l'en-tête arabe affiche « Complet » et aucune pastille n'apparaît.

---

### User Story 5 - Dépublier ou supprimer (Priority: P2)

**Why this priority**: retirer une action erronée ou obsolète du site.

**Independent Test**: dépublier une action ; elle disparaît du site et redevient « Brouillon ».

**Acceptance Scenarios**:

1. **Given** une action publiée, **When** je la dépublie, **Then** elle disparaît du site dans la minute et son statut redevient « Brouillon » ; son contenu est conservé.
2. **Given** un administrateur, **When** il supprime une action, **Then** une confirmation est demandée ; après confirmation, l'action disparaît du backoffice et du site.
3. **Given** un éditeur, **When** il ouvre une action, **Then** le bouton « Supprimer l'action » n'est pas proposé, et une demande de suppression directe est refusée.

---

### User Story 6 - Retrouver ses actions (Priority: P2)

**Acceptance Scenarios**:

1. **Given** des actions sur deux années, **When** j'ouvre la liste, **Then** elle est groupée par année scolaire (la plus récente d'abord) avec le nombre d'actions par année, et chaque ligne affiche miniature, titre FR, statut, pastille « AR incomplet », auteur et date de dernière modification.
2. **Given** la liste, **When** je filtre par statut (Tous, Brouillon, Publié, Modifications non publiées) ou recherche un mot du titre, **Then** seules les actions correspondantes s'affichent.

---

### Edge Cases

- **Année scolaire sans action publiée** : son onglet n'apparaît pas sur le site ; si aucune action n'est publiée, la section « Actions » du site affiche un repère `[À CONFIRMER]` plutôt qu'une liste inventée.
- **Années scolaires** : la liste proposée est générée automatiquement — année en cours et années précédentes jusqu'à 2024-2025 ; l'année change au 1er septembre (ex. le 31 août 2026 → 2025-2026, le 1er septembre 2026 → 2026-2027). L'onglet ouvert par défaut sur le site est la plus récente année ayant au moins une action publiée.
- **Modifications simultanées** : la seconde personne à enregistrer reçoit « Cette action a été modifiée par <prénom nom> à <hh:mm>. Recharger ? » ; rien n'est écrasé.
- **Chargement de l'action en échec** : l'erreur s'affiche avec « Réessayer » ; le formulaire et ses boutons ne s'affichent qu'une fois l'action chargée, pour qu'un enregistrement ne crée jamais une deuxième action.
- **Publication incomplète** : refusée tant que le titre FR, le titre AR, la photo ou sa description (texte alternatif) FR manquent, avec la liste des manques ; l'enregistrement reste possible.
- **Champs AR facultatifs vides** (lieu, description, mention courte, libellé de résultat) : avertissement à la publication, sans blocage ; sur le site AR, le champ vide n'est pas affiché (jamais de repli sur le français) ; un résultat sans libellé AR est masqué sur le site AR.
- **Photo** : choisie dans la médiathèque ou téléversée (SPEC 003), affichée au format 3:2 ; la remplacer ne supprime pas l'ancienne de la médiathèque.
- **Suppression d'une action mise en avant** : son année n'a plus d'action mise en avant ; l'ordre restant est conservé.
- **Changement d'année scolaire d'une action** : elle passe en dernière position de sa nouvelle année et perd la mise en avant si une autre action de cette année l'a déjà.
- **Textes trop longs** : au-delà de la limite (titre 140, lieu 80, description 300, mention courte 80, libellé de résultat 120), le compteur passe au rouge et l'enregistrement est refusé.
- **Texte contenant du balisage** : affiché comme texte brut ; caractères de contrôle et caractères invisibles d'inversion du sens d'écriture refusés (comme pour l'accroche).
- **Date** : obligatoire ; une date future est acceptée (action à venir).
- **Aperçu ou publication avec saisie non enregistrée** : l'écran enregistre d'abord ; en cas d'erreur, rien ne s'ouvre et les erreurs s'affichent.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Les éditeurs et administrateurs DOIVENT pouvoir créer, modifier, réordonner, publier et dépublier une action ; seuls les administrateurs DOIVENT pouvoir la supprimer (interface et API). Un visiteur non connecté DOIT être refusé.
- **FR-002**: Une action DOIT avoir : photo (affichée en 3:2), date, année scolaire, lieu FR/AR, titre FR/AR, description FR/AR, mention courte FR/AR, 0 à 4 résultats chiffrés (admis, total, libellé FR/AR, ordre), indicateur « mise en avant », ordre dans son année.
- **FR-003**: L'enregistrement DOIT exiger le titre FR et la date ; la publication DOIT exiger en plus le titre AR, la photo et la description FR de la photo, et refuser sinon en listant les manques.
- **FR-004**: Chaque action DOIT suivre le cycle Enregistrer / Aperçu / Publier : « Enregistrer » modifie la version de travail sans toucher au site ; « Aperçu » montre la version de travail sur la page réelle sous un bandeau « Aperçu — non publié » (mêmes règles de lien d'aperçu que la SPEC 004) ; « Publier » remplace la version publiée de façon atomique. L'écran DOIT afficher « Brouillon », « Publié » ou « Modifications non publiées », l'auteur et la date de dernière modification.
- **FR-005**: La liste DOIT être groupée par année scolaire (compteur par année), filtrable par statut, avec recherche sur le titre, et afficher pour chaque action miniature, titre, statut, complétude AR, auteur et date de dernière modification.
- **FR-006**: Le système DOIT détecter les modifications concurrentes : un enregistrement ou une publication sur une version périmée DOIT être refusé avec un message nommant l'auteur et l'heure de la modification concurrente, et proposant de recharger.
- **FR-007**: Le système DOIT refuser un résultat qui ne respecte pas `0 ≤ admis ≤ total` (total ≥ 1) et plus de 4 résultats par action ; l'écran DOIT désactiver l'ajout au-delà de 4 (« 4 maximum »).
- **FR-008**: Une seule action publiée par année scolaire PEUT être mise en avant ; publier une autre action mise en avant DOIT retirer la mise en avant de la précédente. Sur le site, l'action mise en avant s'affiche en premier dans son année, en grand format.
- **FR-009**: L'utilisateur DOIT pouvoir réordonner les actions d'une année par glisser-déposer sur ordinateur et par boutons « Monter » / « Descendre » au toucher et au clavier ; l'ordre s'applique au site sans republier chaque action.
- **FR-010**: Les années scolaires proposées DOIVENT être générées automatiquement, de 2024-2025 à l'année en cours, avec bascule au 1er septembre ; l'année est préremplie à partir de la date de l'action.
- **FR-011**: La complétude AR DOIT être calculée sur les quatre champs textuels (titre, lieu, description, mention courte) : un champ compte comme manquant quand son équivalent FR est rempli et lui vide ; l'écran affiche « n / m champs » ou « Complet », et la liste la pastille « AR incomplet ». Les libellés AR de résultats manquants DOIVENT aussi être signalés sur leur ligne.
- **FR-012**: La publication DOIT avertir, sans bloquer, des champs AR facultatifs vides.
- **FR-013**: Dépublier DOIT retirer l'action du site et la ramener au statut « Brouillon » en conservant son contenu ; supprimer (administrateur) DOIT demander une confirmation puis retirer définitivement l'action.
- **FR-014**: Le site public DOIT afficher, par onglet d'année scolaire (seulement les années ayant au moins une action publiée, la plus récente d'abord), les actions publiées dans leur ordre, chacune avec photo, date, lieu, titre, description et ses résultats ou à défaut sa mention courte, dans la langue demandée ; une publication, dépublication ou un changement d'ordre DOIT y être visible au plus 60 secondes après.
- **FR-015**: Sur le site, un champ vide dans la langue affichée NE DOIT PAS être remplacé par l'autre langue : il n'est pas affiché ; un résultat sans libellé dans la langue affichée est masqué.
- **FR-016**: Un texte dépassant la limite de son champ DOIT être refusé à l'enregistrement, avec un compteur de caractères visible ; l'enregistrement DOIT être atomique et afficher chaque erreur à côté de son champ sans perte du reste de la saisie.
- **FR-017**: Les textes DOIVENT être affichés comme du texte brut ; les caractères de contrôle et d'inversion invisible du sens d'écriture DOIVENT être refusés.
- **FR-018**: Chaque création, enregistrement, publication, dépublication, changement d'ordre et suppression DOIT être inscrit au journal d'activité (auteur, action, horodatage).
- **FR-019**: Les écrans DOIVENT être utilisables au téléphone (liste en cartes, formulaire plein écran, onglets FR / AR, barre d'actions collante) et sur ordinateur (liste et édition côte à côte, colonnes FR / AR), conformément aux maquettes.

### Key Entities *(include if feature involves data)*

- **Action** : version publiée et version de travail (photo, date, année scolaire, lieu FR/AR, titre FR/AR, description FR/AR, mention courte FR/AR, résultats) ; statut (brouillon, publié, modifications non publiées) ; mise en avant ; ordre dans l'année ; numéro de version pour le verrou optimiste ; créée par / le, modifiée par / le, publiée par / le.
- **Résultat d'action** : admis, total, libellé FR/AR, ordre ; appartient à une version d'une action.
- **Année scolaire** : valeur dérivée (« 2025-2026 »), non saisie librement.
- **Média** : photo provenant de la médiathèque (SPEC 003), avec sa description FR/AR.
- **Entrée du journal** : trace d'une opération sur une action (SPEC 001).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un éditeur publie une action complète (photo, FR, AR) au téléphone en moins de 5 minutes.
- **SC-002**: Aucune action publiée n'a de titre AR vide (0 cas ; contrainte vérifiée par test).
- **SC-003**: Une modification enregistrée mais non publiée n'est jamais visible par un visiteur (0 cas sur l'ensemble des tests).
- **SC-004**: L'ordre et la mise en avant affichés sur le site correspondent à 100 % à ceux définis dans le backoffice, en FR comme en AR (test E2E).
- **SC-005**: Un éditeur ne peut supprimer aucune action, ni par l'interface ni par l'API.
- **SC-006**: Aucune modification n'est perdue en cas d'édition simultanée (0 écrasement silencieux).
- **SC-007**: 100 % des opérations listées en FR-018 laissent une entrée dans le journal d'activité.

## Assumptions

- Les SPEC 001 (authentification, rôles, journal), 003 (médiathèque), 004 (cycle Enregistrer / Aperçu / Publier, lien d'aperçu, verrou optimiste, règles de saisie) et 016/017 (coque du backoffice mobile et desktop) sont livrées ; cette spec réutilise leurs mécanismes.
- **Liste mobile** : il n'existe pas de planche `BO-Mobile-Actions` ; la liste mobile reprend le motif de la colonne de gauche de `BO-PC-Actions` (onglets d'années avec compteur, cartes avec miniature, titre, statut, « AR incomplet ») en pleine largeur, avec un bouton « Nouvelle action » ; l'écart est signalé pour la maquette.
- **Bouton « Enregistrer » au téléphone** : la planche mobile ne montre que « Aperçu » et « Publier » ; comme pour les SPEC 004/005, la barre d'actions reçoit aussi « Enregistrer ».
- **« 3 maximum » sur `BO-Mobile-Action`** : la spec fonctionnelle (FR-002) fixe 4 ; on retient 4 et on signale l'écart.
- **Filtre par statut** : absent des maquettes, ajouté sous les onglets d'années (liste déroulante), FR-005 l'exigeant.
- **Dépublier** : absent des maquettes ; proposé dans le menu de l'écran d'édition (bouton secondaire « Dépublier ») quand l'action est publiée.
- **Mise en avant unique par année** : « affichée en premier dans son année, en grand format » n'a de sens que pour une seule action ; on l'impose.
- **Réordonner** : l'ordre est un réglage de liste, appliqué directement au site (comme le glisser-déposer de la maquette « Glissez les actions pour changer leur ordre sur le site »), sans passer par le cycle de publication ; il ne concerne que les actions publiées pour le site.
- **« Recadrer »** : le recadrage au format 3:2 suit les capacités de la médiathèque (SPEC 003) ; s'il n'y est pas disponible, la photo est affichée recadrée au centre en 3:2.
- **Historique** (lien sur la maquette) : renvoie au journal d'activité filtré sur l'action ; pas de restauration de version dans cette spec.
- Les limites de longueur sont déduites de la maquette (description « 118 / 300 ») avec une marge ; elles pourront être ajustées au plan.
- Les contenus de la maquette (titres, chiffres) sont des exemples ; aucune action n'est préchargée.
- L'interface d'administration est en français seulement ; l'arabe ne concerne que les valeurs saisies.
