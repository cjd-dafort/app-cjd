# Feature Specification: Vues PC — bureau et partenaires

**Feature Branch**: `033-vues-bureau-partenaires`

**Created**: 2026-12-27

**Status**: Draft

**Input**: `docs/specs-input/033-vues-bureau-partenaires/spec-input.md`, qui regroupe les vues 007.3 « Bureau »,
007.1 « Membre du bureau », 007.2 « Partenaires », 007.4 « Anciens membres », 007.5 « Recadrer un portrait » et 007.6
« Textes Devenir partenaire ». Leurs `spec-input.md` font partie de cette spec : textes et messages y sont repris tels
quels et ne sont pas recopiés ici.

**Specs parentes** : SPEC 007 (bureau et partenaires), SPEC 003.1 (recadrage), 011.2 (listes sur ordinateur), 011.3
(saisie, confirmations, annulation).

## Maquettes de référence *(mandatory for UI features)*

Artifact de maquette, version `1798353991-c599`.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Bureau actuel | `BO-Mobile-Bureau` (inchangée) | `BO-PC-Bureau` |
| Membre du bureau | `BO-Mobile-Bureau-Membre` (inchangée) | `BO-PC-Bureau-Membre` |
| Partenaires | `BO-Mobile-Bureau`, `BO-Mobile-Bureau-Partenaire` (inchangées) | `BO-PC-Bureau-Partenaire` |
| Anciens membres | `BO-Mobile-Anciens` (inchangée) | `BO-PC-Anciens` |
| Recadrer un portrait | `BO-Mobile-Recadrage` (mode portrait non dessiné) | `BO-PC-Recadrage` |
| Textes « Devenir partenaire » | `BO-Mobile-Bureau`, feuille d'édition (inchangée) | `BO-PC-Bureau`, rubrique des textes |

Le lot porte sur l'ordinateur (à partir de 1024 px). Au téléphone, rien ne change et rien ne doit régresser. Aucun
défilement horizontal de 360 à 1920 px.

## Clarifications

### Session 2026-12-27

Réponses prises d'après la carte Trello, les entrées du lot et la maquette (déroulé autonome) ; réexaminables.

- Q: Les ajouts au téléphone (années au bureau à saisir, mode portrait du recadrage, « Monter » / « Descendre » sur
  la liste) sont-ils dans le lot ? → A: Non, hors lot, comme l'indique la carte ; à traiter après dessin.
- Q: La SPEC 007 exige le nom et la fonction en français ; la vue 007.1 « seul le nom ». → A: La vue la plus récente
  et la planche font foi : seul le nom est obligatoire, au téléphone comme sur ordinateur. Un membre sans fonction
  s'affiche sur le site sans fonction (rien d'inventé).
- Q: La SPEC 007 fixe l'ordre des quatre publics ; la vue 007.6 permet de le changer. → A: L'ordre devient
  modifiable (administrateur) ; aucun public n'est ajouté ni supprimé.
- Q: Quelles actions proposent « Annuler » pendant 8 secondes ? → A: L'enregistrement d'une modification, le
  changement d'ordre et le passage groupé en « Ancien ». L'ajout et la suppression n'en proposent pas (la suppression
  est confirmée ; l'ajout s'annulerait par une suppression, réservée aux administrateurs).
- Q: Un éditeur voit-il « Fiche membre liée » ? → A: Non : le registre reste réservé aux administrateurs (SPEC 007.1,
  règle de sécurité inchangée), y compris pour la liste de choix.
- Q: « Années au bureau » : quel format, et où s'affichent-elles ? → A: Texte libre court et facultatif (« ex.
  2023-2025 »), saisi pour un ancien, affiché au backoffice seulement (liste, fiche, liste des anciens au téléphone).
  Jamais sur le site. Elles sont conservées si le membre redevient actif.
- Q: Que contient « Exporter » ? → A: Selon la SPEC 011.2 : Excel et PDF des lignes affichées ou sélectionnées, avec
  les colonnes du tableau ; la fiche liée au registre n'est pas exportée.
- Q: Formats du logo ? → A: SVG, PNG, JPG et WebP, avec les contrôles existants des médias.
- Q: Après la revue de maquette, jusqu'où suivre les planches ? → A: (demande du responsable) strictement. Le
  recadrage d'un portrait sur ordinateur est une page à côté du menu (`BO-PC-Recadrage` : « Utiliser ce cadrage »,
  « Recentrer », « Remplacer », aperçu Français / العربية et Ordinateur / Téléphone) ; les autres recadrages gardent
  la fenêtre de la SPEC 003.1. « Statut » et « Position n sur le site » apparaissent aussi pour un nouveau membre ; les
  anciens sont numérotés à la suite du bureau actuel ; le titre de l'aperçu est celui de la planche (décision qui
  remplace celle de reprendre « L'équipe »).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Gérer la liste du bureau (Priority: P1) — vue 007.3

**Why this priority**: écran d'entrée du domaine ; les autres vues en partent.

**Independent Test**: changer l'ordre de deux membres ; le site suit.

**Acceptance Scenarios**:

1. **Given** la rubrique « Bureau », **When** je clique sur un membre, **Then** sa fiche s'ouvre à droite de la liste.
2. **Given** l'en-tête, **When** je change de rubrique, **Then** le bouton devient « Ajouter un membre » ou « Ajouter un
   partenaire » ; il est absent dans la rubrique des textes.
3. **Given** la liste triée par ordre, **When** je fais glisser une ligne par sa poignée, ou que j'utilise les flèches
   haut et bas sur la poignée, **Then** l'ordre du site change, avec « Ordre mis à jour sur le site » annulable.
4. **Given** des membres cochés, **When** je clique « Passer en « Ancien » », **Then** ils quittent le site, avec
   « Passés en « Ancien », retirés du site » annulable.
5. **Given** une recherche « Nom ou fonction » sans résultat, **Then** « Aucun résultat pour ces filtres » propose de
   les effacer.

### User Story 2 - Modifier ou ajouter un membre (Priority: P1) — vue 007.1

**Independent Test**: ajouter un membre avec son nom seul ; le site affiche ses initiales.

**Acceptance Scenarios**:

1. **Given** « Nouveau membre », **When** le nom est vide, **Then** « Ajouter » est grisé avec sa raison ; avec le nom
   seul, le membre est ajouté et le site affiche ses initiales.
2. **Given** une fiche modifiée, **When** j'enregistre, **Then** le site change tout de suite et « Annuler » reste
   proposé 8 secondes.
3. **Given** une fiche sans changement, **Then** « Enregistrer » est grisé.
4. **When** je choisis « Ancien » et enregistre, **Then** le membre quitte le site et passe dans l'onglet « Anciens ».
5. **Given** un administrateur, **When** il clique « Supprimer », **Then** la fiche demande confirmation avec le texte
   de la vue ; un éditeur n'a pas ce bouton et le serveur le refuse.
6. **Given** un administrateur, **When** il choisit une fiche du registre et enregistre, **Then** le lien est gardé.
7. **Given** une fiche modifiée, **When** je la quitte sans enregistrer, **Then** « Des modifications ne sont pas
   enregistrées. » propose « Continuer » ou « Abandonner ».

### User Story 3 - Gérer les partenaires (Priority: P1) — vue 007.2

**Independent Test**: ajouter un partenaire avec son logo, changer l'ordre, le voir sur le site.

**Acceptance Scenarios**:

1. **Given** « Nouveau partenaire » sans nom ou sans logo, **Then** « Ajouter » est grisé avec sa raison.
2. **Given** la liste, **Then** elle montre l'ordre, le logo, le nom, le site web (« Pas de lien ») et « Visible » ou
   « Masqué » ; la sélection propose « Exporter la sélection ».
3. **Given** la fiche, **When** je désactive « Visible sur le site » et enregistre, **Then** le logo quitte le site.
4. **Given** un partenaire bailleur d'une subvention, **Then** la fiche le signale (intitulé montré aux seuls
   administrateurs).
5. **Given** un administrateur, **When** il clique « Supprimer », **Then** la fiche demande confirmation avec le texte
   de la vue.
6. **Given** un partenaire sans lien, **Then** son logo n'est pas cliquable sur le site.

### User Story 4 - Suivre les anciens membres (Priority: P2) — vue 007.4

**Independent Test**: réactiver un ancien membre ; il revient sur le site.

**Acceptance Scenarios**:

1. **Given** l'onglet « Anciens », **Then** la colonne « Fonction » ajoute les années (« Trésorier · 2023-2025 »), sans
   poignée d'ordre.
2. **Given** la fiche d'un ancien, **Then** elle affiche « Absent du site · {années} » et le champ « Années au bureau ».
3. **When** je choisis « Actif » puis « Enregistrer », **Then** la personne revient sur le site et dans « Bureau
   actuel ».
4. **Given** le téléphone, **Then** la liste des anciens affiche les années à côté de la fonction.

### User Story 5 - Recadrer un portrait (Priority: P2) — vue 007.5

**Independent Test**: cadrer un portrait ; il apparaît ainsi sur le site après « Enregistrer ».

**Acceptance Scenarios**:

1. **Given** une fiche avec portrait, **When** je clique « Recadrer », **Then** l'écran de recadrage s'ouvre avec un
   cadre rond et « Glissez la photo pour bien placer le visage. ».
2. **When** je déplace la photo, **Then** l'aperçu « La section entière » (tous les membres actifs, en français et en
   arabe) et « Taille réelle » suivent, avec le nom et la fonction en cours de saisie.
3. **When** je valide, **Then** je reviens à la fiche, sans perdre ma saisie, avec « Cadrage prêt : enregistrez la
   fiche pour le mettre en ligne » ; le site ne change qu'après « Enregistrer ».

### User Story 6 - Modifier les textes « Devenir partenaire » (Priority: P2) — vue 007.6

**Independent Test**: modifier le texte des entreprises ; la carte du site change.

**Acceptance Scenarios**:

1. **Given** la rubrique des textes, **Then** un tableau « Publics visés » donne l'ordre, le public, le texte en
   français et en arabe, avec la recherche « Public ou texte ».
2. **Given** un administrateur, **When** il enregistre une fiche, **Then** le site change tout de suite dans les deux
   langues, avec « Enregistré et visible sur le site ».
3. **Given** un administrateur, **When** il change l'ordre (poignée, « Monter », « Descendre »), **Then** les cartes du
   site suivent.
4. **Given** un éditeur, **Then** les textes sont en lecture seule et le serveur refuse toute modification.

### Edge Cases

- Modification simultanée : message existant de la SPEC 007 (auteur, heure, « Recharger ? ») ; rien n'est écrasé. Une
  annulation sur une fiche modifiée depuis est refusée et le dit.
- Ordre ou passage groupé sur une liste qui a changé ailleurs : refusé, la liste est relue.
- La poignée d'ordre disparaît quand la liste est triée autrement, filtrée par une recherche, ou sur « Anciens ».
- Fiche du registre supprimée : le lien disparaît sans erreur.
- Aucun membre actif ou aucun partenaire : liste vide expliquée ; le site garde son repère `[À CONFIRMER]`.
- Fonction absente : ni repli sur l'autre langue ni texte inventé, sur le site comme dans l'aperçu.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Chaque vue DOIT reprendre les textes, actions et états de sa planche PC et de son `spec-input.md`, dont
  les exigences sont citées `SPEC-007.x/FR-xxx`.
- **FR-002**: Les listes DOIVENT suivre la SPEC 011.2, la saisie, les confirmations et l'annulation la SPEC 011.3, le
  recadrage la SPEC 003.1, sans redéfinir ces règles.
- **FR-003**: L'écran « Bureau et partenaires » DOIT avoir un en-tête commun et trois rubriques : « Bureau » (onglets
  « Bureau actuel », « Anciens »), « Partenaires », « Textes « Devenir partenaire » », la fiche à droite de la liste.
- **FR-004**: Seul le nom d'un membre DOIT être obligatoire ; le nom et le logo d'un partenaire.
- **FR-005**: Un membre DOIT pouvoir porter des « Années au bureau » facultatives, jamais publiées sur le site.
- **FR-006**: L'ordre des membres actifs, des partenaires et des publics DOIT pouvoir changer par la poignée, les
  flèches du clavier et « Monter » / « Descendre ».
- **FR-007**: Les quatre publics NE DOIVENT être ni ajoutés ni supprimés ; texte et ordre réservés aux
  administrateurs (interface et API).
- **FR-008**: La suppression définitive et le lien au registre DOIVENT rester réservés aux administrateurs.
- **FR-009**: Le cadre d'un portrait DOIT être carré, affiché en cercle.
- **FR-010**: Chaque changement DOIT être publié au plus en 60 secondes et inscrit au journal comme aujourd'hui.

### Key Entities *(include if feature involves data)*

- **Membre du bureau** : ajoute « Années au bureau » ; la fonction française devient facultative.
- **Partenaire** : inchangé.
- **Public visé** : quatre fixes ; leur ordre devient modifiable.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Les six vues sont conformes à leurs planches à 1440 px, sans écart de texte ni d'action.
- **SC-002**: Un changement de bureau complet (6 membres) se fait en moins de 10 minutes.
- **SC-003**: 100 % des scénarios d'acceptation sont couverts par un test.
- **SC-004**: Aucune régression au téléphone (390 px) et aucun défilement horizontal de 360 à 1920 px.
- **SC-005**: Tout le parcours est réalisable au clavier seul, en français comme en arabe sur le site.

## Assumptions

- « Voir sur le site », les messages d'erreur et les états non dessinés (chargement, échec, conflit) gardent le
  comportement existant.
- Les noms, fonctions et textes de la maquette sont des exemples ; rien n'en est recopié comme contenu.
- Le titre de l'aperçu « La section entière » est celui de la planche (« Le bureau : six étudiants à la tête du club » / « المكتب التنفيذي: ستة طلاب يقودون النادي »), même si le site public titre la section « L'équipe ».
