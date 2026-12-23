# Feature Specification: Historique et suppression d'une action (enfant de la SPEC 006)

**Feature Branch**: `006.2-historique-suppression-action`

**Created**: 2026-12-22

**Status**: Implemented

**Input**: User description: "docs/specs-input/006.2-historique-suppression-action/spec-input.md (SPEC 006.2 — Historique et
suppression d'une action, enfant de la 006, priorité P2, dépend des SPEC 006 et 011)"

**Spec parente** : SPEC 006 — Actions (`specs/006-actions/`). La SPEC 006 a livré le cycle Enregistrer / Aperçu /
Publier, la suppression réservée aux administrateurs et le journal d'activité des actions ; son hypothèse « Historique
= lien vers le journal filtré, pas de restauration » est **remplacée** par la présente spec : chaque enregistrement et
chaque publication deviennent une version consultable et restaurable. La confirmation de suppression est alignée sur
les planches.

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble ; aucun
défilement horizontal de 360 à 1920 px.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Historique des versions | `BO-Mobile-Action-Historique` | `BO-PC-Action-Historique` |
| Confirmation de suppression | feuille du bas dans `BO-Mobile-Action` | dialogue dans `BO-PC-Actions` |
| Accès à l'historique (rappel) | lien « Historique » de la carte « Dernière modification » de `BO-Mobile-Action` | lien « Historique » de l'en-tête de l'éditeur de `BO-PC-Actions` |

Planches lues dans l'artifact de maquette (source primaire) le 2026-12-22 ; identiques à la copie de secours
`docs/design/sources/`.

Ce que montrent les planches :

- **Historique, mobile** : en-tête blanc avec bouton « Retour » (vers l'éditeur) et titre « Historique » ; rappel
  « Action » + titre de l'action ; une carte contenant une frise verticale, la plus récente en haut. Chaque entrée :
  pastille de couleur (orange = version de travail, vert = version en ligne, gris = ancienne version), libellé
  (« Version de travail », « Publiée », « Brouillon »), pastille d'état éventuelle (« Non publiée » en orange,
  « En ligne » en vert), résumé de ce qui a changé (« Texte arabe du titre ajouté », « Photo recadrée · 2 résultats
  ajoutés », « Première publication », « Création de l'action »), date et auteur (« Aujourd'hui à 09:40 · <nom> »,
  « 12 oct. 2026 à 18:02 · <nom> »). Le bouton « Restaurer » figure seulement sur les anciennes versions. Sous la
  carte, l'aide : « « Restaurer » recopie une ancienne version dans la version de travail. Rien n'est publié avant
  « Publier ». »
- **Historique, desktop** : même frise dans une colonne de 820 px au plus, sous un en-tête avec le fil d'Ariane
  « Actions › <titre de l'action> », le titre « Historique de l'action » et un bouton « Retour à l'édition » ; menu
  latéral avec « Actions » actif.
- **Suppression, mobile** : bouton texte rouge « Supprimer l'action » (icône corbeille) en bas de l'éditeur ; feuille
  du bas « Supprimer cette action ? », texte « « <titre> » disparaît du site, en français et en arabe. Ses photos
  restent dans la médiathèque. Pour la retirer sans la perdre, repassez-la plutôt en brouillon. », boutons
  « Annuler » et « Supprimer » (rouge).
- **Suppression, desktop** : bouton icône corbeille (nom « Supprimer l'action ») dans l'en-tête de l'éditeur ;
  dialogue centré avec le même titre et le même texte, la mention « Réservé aux administrateurs. L'action est inscrite
  au journal. », un bouton « Fermer », « Annuler » et « Supprimer l'action » (rouge).

Les noms, dates et contenus des planches sont des exemples ; rien n'en est recopié comme contenu.

## Clarifications

### Session 2026-12-22

Réponses prises par défaut (option recommandée, appuyée sur la SPEC 006, la SPEC 003.1, les planches ou le code
livré) ; réexaminables par le bureau.

- Q: La mise en avant fait-elle partie d'une version (et donc de ce que « Restaurer » reprend) ? → A: Oui : elle est
  enregistrée avec la version de travail (modèle de données de la SPEC 006) ; la changer puis enregistrer crée une
  version.
- Q: Une version conserve-t-elle les cadrages de la photo (carte 3:2, mise en avant 16:9) ? → A: Non : les cadrages
  appartiennent à la photo dans la médiathèque (SPEC 003.1) ; une version conserve la photo choisie, et restaurer la
  reprend avec ses cadrages actuels. Le résumé « Photo recadrée » des planches n'est pas produit.
- Q: Faut-il un « Restaurer » sur la version en ligne pour abandonner les modifications non publiées ? → A: Non,
  fidèle aux planches ; abandonner ses modifications d'un geste est hors périmètre `[À CONFIRMER]`.

### Session 2026-12-23

- Q: « Publier » avec une saisie non enregistrée crée un enregistrement puis une publication au contenu identique :
  faut-il afficher les deux ? → A: Non (décision de l'utilisateur, validation T031) : l'enregistrement reste conservé
  mais n'est pas listé ; quatre entrées pour le test indépendant de l'US1, pas cinq.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Revenir à une version précédente (Priority: P2)

Un éditeur ou un administrateur a enregistré ou publié une modification malheureuse (mauvaise photo, texte
effacé). Il ouvre « Historique » depuis l'éditeur de l'action, voit la liste des versions avec, pour chacune, la date,
l'auteur et ce qui a changé, repère la version en ligne et la version de travail, puis restaure une ancienne version :
elle est recopiée dans la version de travail, qu'il vérifie en aperçu avant de publier.

**Why this priority**: évite de retaper à la main un contenu perdu ; utile mais non bloquant pour publier des
actions (P2, comme dans la spec d'entrée).

**Independent Test**: créer une action (brouillon), la publier, remplacer sa photo et publier, puis modifier le titre
arabe et enregistrer ; ouvrir « Historique » en 390 px puis en 1440 px ; vérifier les quatre entrées, leurs libellés,
résumés, dates et auteurs ; restaurer la première publication ; vérifier que la version de travail reprend son
contenu, que le site affiche toujours la version publiée et que l'écran indique « Modifications non publiées ».

**Acceptance Scenarios**:

1. **Given** une action enregistrée et publiée plusieurs fois, **When** j'ouvre « Historique » depuis son éditeur,
   **Then** je vois ses versions de la plus récente à la plus ancienne, chacune avec sa date, son auteur et le résumé
   de ce qui a changé ; la version en ligne porte « En ligne » et, si elle diffère, la version de travail porte « Non
   publiée ».
2. **Given** l'historique ouvert, **When** je touche « Restaurer » sur une ancienne version, **Then** son contenu
   (photo, date, année scolaire, textes FR et AR, mise en avant, résultats) est recopié dans la version de travail,
   un message confirme la restauration et l'éditeur s'ouvre sur ce contenu ; le site affiche toujours la version
   publiée tant que je n'ai pas touché « Publier ».
3. **Given** une ancienne version restaurée, **Then** la restauration apparaît en tête de l'historique comme nouvelle
   version de travail (résumé « Version du <date> restaurée ») et est inscrite au journal d'activité.
4. **Given** une version restaurée, **When** je touche « Publier », **Then** le site affiche ce contenu et
   l'historique compte une nouvelle entrée « Publiée · En ligne ».
5. **Given** l'historique, **Then** la version de travail et la version en ligne n'offrent pas « Restaurer » ; seules
   les anciennes versions l'offrent.
6. **Given** un trésorier ou un visiteur non connecté, **When** il demande l'historique ou une restauration, **Then**
   la demande est refusée.

---

### User Story 2 - Supprimer une action (Priority: P2, administrateur)

Un administrateur veut retirer définitivement une action créée par erreur ou en double. Il touche « Supprimer
l'action » ; une confirmation lui rappelle que l'action disparaît du site en français et en arabe, que les photos
restent dans la médiathèque, et lui suggère plutôt de la repasser en brouillon s'il veut seulement la retirer du site.
Il confirme ; l'action disparaît du backoffice et du site, et la suppression est inscrite au journal.

**Why this priority**: opération rare, mais irréversible : la confirmation doit être claire et réservée au bon rôle.

**Independent Test**: en administrateur, ouvrir une action publiée dont la photo sert aussi ailleurs ; toucher
« Supprimer l'action » en 390 px puis en 1440 px ; vérifier le texte de la confirmation ; annuler puis confirmer ;
vérifier que l'action a disparu de la liste et du site FR et AR, que la photo est toujours dans la médiathèque et que
le journal contient l'entrée ; en éditeur, vérifier que le bouton est absent et la demande refusée.

**Acceptance Scenarios**:

1. **Given** un administrateur dans l'éditeur d'une action publiée, **When** il touche « Supprimer l'action »,
   **Then** une confirmation « Supprimer cette action ? » rappelle que « « <titre> » disparaît du site, en français et
   en arabe », que ses photos restent dans la médiathèque, et propose plutôt de la repasser en brouillon.
2. **Given** la confirmation ouverte, **When** il touche « Annuler » (ou ferme), **Then** rien n'est supprimé et le
   focus revient sur « Supprimer l'action ».
3. **Given** la confirmation ouverte, **When** il confirme, **Then** l'action disparaît de la liste du backoffice et
   du site en FR et en AR, un message confirme la suppression, la liste de l'année reste affichée, et le journal
   d'activité contient une entrée (auteur, titre de l'action, date).
4. **Given** une action supprimée, **Then** ses photos sont toujours dans la médiathèque, utilisables ailleurs.
5. **Given** un éditeur, **When** il ouvre une action, **Then** « Supprimer l'action » n'est pas proposé et une
   demande de suppression directe est refusée (règle de la SPEC 006, inchangée).

---

### Edge Cases

- **Action jamais publiée** : l'historique ne contient aucune entrée « En ligne » ; la version de travail est la plus
  récente ; les anciennes versions restent restaurables.
- **Version de travail identique à la version en ligne** : une seule entrée en tête, « Publiée · En ligne » ; pas
  d'entrée « Version de travail · Non publiée ».
- **Enregistrement sans aucun changement** : aucune nouvelle version n'est créée.
- **Enregistrement publié tel quel juste après** (cas de « Publier » avec une saisie non enregistrée) : les deux
  versions sont conservées, mais l'historique n'affiche que la publication, qui porte le résumé des changements.
  L'enregistrement reste affiché si une autre personne a publié, s'il est la plus ancienne version, ou si la publication
  ne montre pas tous ses changements (« Première publication », retour à une valeur déjà en ligne).
- **Restauration d'une version identique à la version de travail** : aucune nouvelle version ; message « Cette
  version est déjà la version de travail. »
- **Modifications non enregistrées dans l'éditeur** au moment d'ouvrir l'historique : avant de quitter l'éditeur,
  une confirmation « Quitter sans enregistrer ? » propose « Quitter » ou « Rester » ; rien n'est enregistré à l'insu
  de l'utilisateur. Cette garde ne vaut que pour le lien « Historique » (l'éditeur n'en avait pas ; l'étendre à toute
  la navigation sort du périmètre).
- **Modification concurrente** : si la version de travail a changé depuis l'ouverture de l'historique, la
  restauration est refusée avec le message de la SPEC 006 (auteur et heure de la modification concurrente) et la
  proposition de recharger.
- **Photo d'une ancienne version supprimée de la médiathèque** depuis : la version reste listée ; « Restaurer » la
  recopie sans photo et un message invite à choisir une photo avant de publier (la règle de publication de la SPEC
  006 s'applique).
- **Cadrages** : ils appartiennent à la photo dans la médiathèque (SPEC 003.1), pas à la version ; restaurer une
  version reprend la photo choisie avec ses cadrages actuels. Aucun résumé « Photo recadrée » n'est produit (écart
  avec l'exemple des planches, signalé à `verification-maquette`).
- **Mise en avant restaurée** : si la version restaurée était mise en avant alors qu'une autre action de l'année
  l'est déjà, la règle de publication de la SPEC 006 s'applique (à la publication, l'autre action perd la mise en
  avant).
- **Ancienne version dans une autre année scolaire** : restaurer reprend aussi l'année scolaire ; l'action change
  d'année dans la version de travail, comme pour une modification ordinaire.
- **Auteur dont le compte a été désactivé** : son nom reste affiché (les comptes ne sont jamais supprimés, SPEC
  001.3). Auteur inconnu (version initiale reprise d'une action sans auteur enregistré) : « Auteur inconnu ».
- **Historique long** : les 20 versions les plus récentes s'affichent, puis « Voir les versions précédentes » charge
  les suivantes ; aucun défilement horizontal.
- **Résumé de modification long** (beaucoup de champs changés) : au plus trois changements nommés, puis « et N autres
  modifications ».
- **Action supprimée entre-temps** (autre onglet, autre administrateur) : ouvrir l'historique ou restaurer affiche
  « Cette action n'existe plus. » et ramène à la liste.
- **Suppression d'une action en brouillon** : le texte de confirmation indique que l'action n'est pas en ligne au lieu
  de « disparaît du site » et ne suggère pas de la repasser en brouillon.
- **Échec réseau pendant la suppression ou la restauration** : message d'erreur ; rien n'est considéré comme fait ;
  l'utilisateur peut réessayer.
- **Rôle sans accès aux actions** (trésorier) : ni le lien « Historique », ni la page, ni la restauration.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** : Chaque enregistrement qui change le contenu d'une action et chaque publication DOIVENT créer une
  version conservée (et listée dans l'historique, sauf le doublon défini en FR-004), avec : le contenu complet de
  l'action à cet instant (photo choisie, date, année scolaire, lieu, titre, description et mention courte en FR et en
  AR, mise en avant, résultats), le type (enregistrement ou publication), l'auteur, la date et l'heure. La création de
  l'action est la première version.
- **FR-002** : Seul un administrateur DOIT pouvoir supprimer une action (interface et serveur) ; un éditeur, un
  trésorier ou un visiteur non connecté DOIT être refusé.
- **FR-003** : L'éditeur d'une action DOIT proposer un lien « Historique » (mobile : carte « Dernière modification » ;
  desktop : en-tête de l'éditeur) qui ouvre l'historique de cette action.
- **FR-004** : L'historique DOIT lister les versions de la plus récente à la plus ancienne ; chaque entrée affiche son
  libellé (« Version de travail », « Publiée » ou « Brouillon »), le résumé de ce qui a changé par rapport à la
  version précédente, la date (« Aujourd'hui à HH:MM », « Hier à HH:MM », sinon « J mois AAAA à HH:MM ») et l'auteur.
  La version actuellement en ligne DOIT porter « En ligne » ; la version de travail, quand elle diffère de la version
  en ligne, DOIT porter « Non publiée ». Un enregistrement dont la version suivante est sa publication (même
  contenu, même personne, quel que soit le délai) n'est pas listé quand la publication montre déjà tous ses changements ;
  la plus ancienne version est toujours listée.
- **FR-005** : Le résumé de ce qui a changé DOIT être produit automatiquement en français à partir des différences
  avec la version précédente, en nommant les champs et la langue concernés (ex. « Texte arabe du titre ajouté »,
  « Photo remplacée », « 2 résultats ajoutés ») ; la première version porte « Création de l'action » et la première
  publication « Première publication ». La plus ancienne version d'une action créée avant la mise en service de
  l'historique n'a pas de version précédente : elle porte « Version initiale (avant l'historique) ».
- **FR-006** : Chaque ancienne version (ni version de travail, ni version en ligne) DOIT offrir « Restaurer ». Restaurer
  DOIT recopier le contenu de cette version dans la version de travail, sans rien publier ; le site DOIT continuer
  d'afficher la version publiée jusqu'à « Publier ».
- **FR-007** : Une restauration DOIT créer une nouvelle version de travail (résumé « Version du <date> restaurée »),
  respecter la détection des modifications concurrentes de la SPEC 006 et être inscrite au journal d'activité
  (auteur, action, version restaurée, date).
- **FR-008** : Les éditeurs et administrateurs DOIVENT pouvoir consulter l'historique et restaurer ; tout autre rôle
  et tout visiteur non connecté DOIVENT être refusés.
- **FR-009** : L'historique DOIT suivre les planches : sur mobile, écran plein avec « Retour » vers l'éditeur, rappel
  du titre de l'action, frise dans une carte et aide « « Restaurer » recopie une ancienne version dans la version de
  travail. Rien n'est publié avant « Publier ». » ; sur desktop, page avec fil d'Ariane « Actions › <titre> », titre
  « Historique de l'action », bouton « Retour à l'édition » et la même frise.
- **FR-010** : « Supprimer l'action » DOIT ouvrir une confirmation (feuille du bas sur mobile, dialogue sur desktop)
  intitulée « Supprimer cette action ? » qui rappelle que l'action disparaît du site en français et en arabe, que ses
  photos restent dans la médiathèque, et propose plutôt de la repasser en brouillon (texte des planches) ; sur
  desktop, la mention « Réservé aux administrateurs. L'action est inscrite au journal. » s'y ajoute.
- **FR-011** : Après confirmation, l'action DOIT être retirée définitivement du backoffice et du site (FR et AR), avec
  ses versions ; la suppression DOIT être inscrite au journal d'activité avec le titre de l'action, l'auteur et la
  date ; les photos DOIVENT rester dans la médiathèque.
- **FR-012** : Annuler ou fermer la confirmation ne DOIT rien supprimer et DOIT rendre le focus au bouton « Supprimer
  l'action ».
- **FR-013** : Chaque entrée de l'historique et chaque commande DOIVENT offrir une zone tactile d'au moins 44 × 44 px
  et être atteignables au clavier ; le nom accessible de chaque « Restaurer » DOIT nommer la version (libellé et
  date) ; l'historique DOIT être une liste ordonnée annoncée comme telle ; la confirmation DOIT être un dialogue
  modal qui garde le focus.
- **FR-014** : L'historique et la confirmation DOIVENT être lisibles de 360 à 1920 px sans défilement horizontal ;
  les contenus arabes cités dans les résumés DOIVENT s'afficher dans le bon sens d'écriture.

### Key Entities *(include if feature involves data)*

- **Action** (SPEC 006) : version de travail, version publiée, statut, numéro de version pour le verrou optimiste.
  Inchangée, sinon qu'elle possède désormais un historique.
- **Version d'action** (nouvelle) : instantané complet du contenu d'une action (photo choisie, date, année
  scolaire, textes FR/AR, mise en avant, résultats ; sans les cadrages, qui appartiennent à la photo) ; type (création, enregistrement, publication, restauration) ; auteur ; date et
  heure ; version d'origine pour une restauration ; résumé des changements. Appartient à une action et disparaît avec
  elle.
- **Entrée du journal** (SPEC 001 / 011) : trace de la restauration et de la suppression (auteur, opération, titre de
  l'action, date).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** : Un éditeur retrouve et restaure une version antérieure d'une action en 3 touchers au plus depuis
  l'éditeur (« Historique », « Restaurer », confirmation éventuelle), sur mobile comme sur ordinateur.
- **SC-002** : 100 % des enregistrements modifiant le contenu et des publications laissent une version conservée, avec
  date et auteur exacts ; l'historique les affiche toutes, sauf l'enregistrement que représente sa publication (FR-004).
- **SC-003** : Après une restauration, le site affiche la même version qu'avant dans 100 % des cas tant que
  « Publier » n'a pas été touché.
- **SC-004** : Le contenu restauré est identique, champ par champ (FR et AR, photo, résultats), à la version choisie
  dans 100 % des cas testés.
- **SC-005** : Aucun éditeur ne peut supprimer une action, ni par l'interface ni par une demande directe ; 100 % des
  suppressions laissent une entrée au journal.
- **SC-006** : Aucun défilement horizontal de 360 à 1920 px ; score d'accessibilité automatisé ≥ 95 sur l'historique
  et l'éditeur avec la confirmation ouverte, en mobile et en desktop.
- **SC-007** : Les tests E2E des scénarios de l'US1 et de l'US2 passent en format mobile ET desktop.

## Assumptions

- Les SPEC 006 (actions, cycle Enregistrer / Aperçu / Publier, verrou optimiste, suppression réservée aux
  administrateurs), 001/011 (journal d'activité), 003 (médiathèque) et 016/017 (coque mobile et desktop) sont
  livrées. La suppression existe déjà côté serveur et dans l'éditeur ; la présente spec en aligne la confirmation
  sur les planches (le libellé actuel « Supprimer définitivement » devient « Supprimer » sur mobile et « Supprimer
  l'action » sur desktop) et garantit l'inscription au journal.
- **Remplace l'hypothèse de la SPEC 006** « Historique = journal filtré, pas de restauration ».
- **Actions existantes** : l'historique commence à la mise en service de cette spec ; chaque action existante reçoit
  une version initiale reprenant sa version publiée (si elle existe) et sa version de travail (si elle diffère),
  datées et attribuées selon les « publiée par / le » et « modifiée par / le » déjà enregistrés. Aucune version
  antérieure n'est inventée.
- **Conservation** : toutes les versions sont conservées tant que l'action existe ; elles disparaissent avec elle
  (la trace de la suppression reste au journal, conservé 24 mois selon la SPEC 011).
- **Ce qui crée une version** : création, enregistrement modifiant le contenu (mise en avant comprise),
  publication, restauration. Dépublier et changer l'ordre ne créent pas de version (le contenu ne change pas) ; ils
  restent inscrits au journal (SPEC 006 FR-018).
- **Pas de « Restaurer » sur la version en ligne** (fidèle aux planches) : abandonner d'un geste ses modifications
  non publiées pour revenir à la version en ligne est hors périmètre `[À CONFIRMER]` ; l'utilisateur peut restaurer
  une version plus ancienne ou corriger la version de travail à la main.
- **Restauration sans confirmation** : elle ne publie rien et reste elle-même restaurable ; un message confirme
  l'opération.
- **Suggestion « repasser en brouillon »** : texte seulement, comme sur les planches ; pas de bouton « Dépublier »
  dans la confirmation (le bouton « Dépublier » de l'éditeur existe déjà).
- **Interface du backoffice en français** ; les résumés de changements sont en français ; les extraits arabes
  éventuels gardent leur sens d'écriture.
- Les contenus des planches (titre de l'action, noms, dates, résumés) sont des exemples ; aucun n'est préchargé.
