# Feature Specification: Vues PC — menu, tableau de bord et journal

**Feature Branch**: `030-vues-menu-tableau-de-bord`

**Created**: 2026-12-27

**Status**: Draft

**Input**: `docs/specs-input/030-vues-menu-tableau-de-bord/spec-input.md`, qui regroupe les vues 011.5 « Menu et
navigation », 011.4 « Tableau de bord » et 011.1 « Journal d'activité » (mise à jour).

**Specs parentes** : SPEC 011 (tableau de bord et journal), 011.1, 016 et 026 (coque et menu), 011.2 (modèle des
listes sur ordinateur), 011.3 (saisie et confirmations). Leurs règles d'accès et de conservation restent inchangées.

## Maquettes de référence *(mandatory for UI features)*

Artifact de maquette, version `1798353991-c599`, lu le 2026-12-27.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Menu et navigation | `BoTabbar`, `BO-Mobile-Plus` (inchangées) | `BoSidebar`, `BoSidebar-Reduit`, `BO-PC-Caisse-Reduit` |
| Tableau de bord | `BO-Mobile-Accueil` (inchangée) | `BO-PC-Accueil` |
| Journal d'activité | `BO-Mobile-Journal` (inchangée) | `BO-PC-Journal` |

Le lot porte sur l'ordinateur. Au téléphone, rien ne change et rien ne doit régresser (390 px, aucun défilement
horizontal de 360 à 1920 px). Les noms, montants et dates des planches sont des exemples.

## Clarifications

### Session 2026-12-27 — revue de la maquette

Réponse de l'utilisateur à chacune des questions de la revue : « la maquette fait foi ». En conséquence :

- les douze écarts relevés sont corrigés (menu réduit ouvert au survol et au focus sur fond bleu nuit, en-tête, repères
  et densité du tableau de bord, journal) ;
- « À faire » sur ordinateur : un ton unique, verbe en lien, brouillons d'actions et d'actualités regroupés en une tâche
  qui mène à la liste des actions ; « Domaine » du journal en texte simple ;
- bas du menu d'après les planches d'écran (frise, « Voir le site », profil, « Se déconnecter » libellé) : remplace le
  pied repris du composant `BoSidebar` (SPEC 026) ;
- le détail de « Valider n dépenses » nomme les auteurs des saisies (administrateur seul).

### Session 2026-12-27

Réponses prises d'après la carte Trello, la maquette et le code (déroulé autonome) ; réexaminables par le bureau.

- Q: Les ajouts au téléphone demandés par la Doc (ordre et liste « À faire », trois périodes du journal) sont-ils dans
  le lot ? → A: Non, hors lot, comme l'indique la carte ; à traiter dans une spec mobile.
- Q: L'ordre des pages du menu « Finances » diffère entre le composant `BoSidebar` et les planches d'écran. → A: Celui
  des planches d'écran et de la vue 011.5 : « Membres », « Caisse », « Cotisations », « Cartes de membre », « Rapports ».
- Q: « Qui sommes-nous » ne figure pas au menu de la maquette. → A: L'entrée est conservée sous « Contenu du site » :
  c'est aujourd'hui le seul accès à cet écran `[À CONFIRMER]`.
- Q: La planche du tableau de bord ne montre plus les actions de l'année ni les messages récents (SPEC 011, FR-002). →
  A: La planche, plus récente, fait foi : ces deux blocs sont retirés sur ordinateur.
- Q: La planche du journal ne propose que « Aujourd'hui », « 7 » et « 30 derniers jours » (SPEC 011.1, FR-016). → A: La
  planche fait foi sur ordinateur ; sans période choisie, tout le journal est listé. Le téléphone garde ses choix.
- Q: « Rien à faire » et le tableau de bord d'un éditeur ou d'un trésorier ne sont pas dessinés. → A: Le comportement
  actuel est gardé : message « Tout est à jour », et chaque rôle ne voit que les blocs de sa portée.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Se déplacer dans le backoffice (Priority: P1)

Sur ordinateur, je retrouve mes pages dans le menu latéral dessiné, avec « Voir le site », mon profil et « Se
déconnecter » en bas, et les pastilles de ce qui m'attend.

**Why this priority**: le menu est présent sur toutes les vues du lot et des lots suivants.

**Independent Test**: réduire le menu, changer de page, recharger : il reste réduit.

**Acceptance Scenarios**:

1. **Given** une page ouverte, **Then** son menu est ouvert, sa ligne est repérée et un seul menu est ouvert.
2. **Given** le menu réduit, **When** je survole une icône ou l'atteins au clavier, **Then** ses pages s'ouvrent.
3. **Given** une fenêtre de 1300 px ou moins (et d'au moins 1024 px), **Then** le menu est réduit d'office.
4. **Given** le menu, **When** je clique « Se déconnecter », **Then** la session est fermée et la connexion s'affiche.
5. **Given** un administrateur avec des messages non lus et des dépenses à valider, **Then** « Échanges » et
   « Finances » portent leur pastille, lue « {n} à traiter », mise à jour après chaque action sans recharger.

### User Story 2 - Voir ce qui demande mon attention et agir (Priority: P1)

Le tableau de bord montre quatre repères, la liste « À faire » du plus urgent au moins urgent, l'argent par compte,
les dernières activités, une recherche globale et les trois raccourcis.

**Why this priority**: c'est le point d'entrée quotidien du bureau.

**Independent Test**: valider les dépenses en attente : la tâche disparaît et les suivantes remontent.

**Acceptance Scenarios**:

1. **Given** des données, **Then** « Disponible », « Cotisations à ce jour », « Membres actifs » et « Actions sur le
   site » affichent les mêmes nombres que les vues correspondantes.
2. **Given** plusieurs tâches, **Then** elles suivent l'ordre du tableau de FR-008, et le bouton de chacune ouvre la vue
   où elle se traite.
3. **Given** la recherche, **When** je tape un nom sans accents, **Then** six résultats au plus s'affichent avec leur
   type, puis « {n} autres : précisez la recherche » ; sans résultat : « Aucune action ni aucun membre trouvé. » ;
   « Échap » vide la recherche.
4. **Given** un éditeur, **Then** il ne voit ni finances ni paramètres, et la recherche ne lui renvoie aucun membre.
5. **Given** un trésorier, **Then** il ne voit que les repères, tâches, comptes et activités de finance.
6. **Given** rien à faire, **Then** « Tout est à jour » s'affiche.
7. **Given** les raccourcis, **Then** « Nouvelle action », « Dépense » et « Encaisser une cotisation » ouvrent le
   formulaire correspondant.

### User Story 3 - Consulter le journal comme les autres listes (Priority: P2, administrateur)

Le journal adopte sur ordinateur le modèle commun des listes : onglets, filtres, tri, sélection, fiche à côté de la
liste, pagination ajustée à la hauteur et exports.

**Why this priority**: l'écran existe déjà et remplit sa fonction ; c'est une mise en conformité.

**Independent Test**: changer un rôle, ouvrir sa ligne : la fiche montre « Avant » et « Après ».

**Acceptance Scenarios**:

1. **Given** le journal, **When** je clique une ligne, **Then** sa fiche s'ouvre avec « Voir dans {vue} », absent pour
   une connexion.
2. **Given** les onglets « Tout », « Finances », « Contenu et messages », « Comptes et connexions », **Then** chacun
   annonce son nombre de lignes et ne montre que ses domaines.
3. **Given** des filtres et des lignes cochées, **When** je clique « Exporter la sélection », **Then** le fichier (Excel
   ou PDF) contient exactement ces lignes, et l'export est inscrit au journal.
4. **Given** un non-administrateur, **Then** la liste, la fiche et les exports lui sont refusés par le serveur.

### Edge Cases

- Élément du journal supprimé depuis : « Voir dans {vue} » ouvre la liste de la vue, sans erreur.
- Numéro Bankily ou Masrvi déjà renseigné, mois déjà clôturé, aucun brouillon : la tâche n'apparaît pas.
- Un bloc dont la donnée manque affiche `[À CONFIRMER]` ; aucun nombre n'est inventé.
- Chargement en échec du tableau de bord ou du journal : message et « Réessayer ».
- Stockage de l'appareil indisponible : le menu fonctionne, sans mémoriser son état.

## Requirements *(mandatory)*

### Functional Requirements

**Menu (SPEC-011.5)**

- **FR-001**: Le menu latéral DOIT présenter « Tableau de bord » puis « Contenu du site », « Échanges », « Finances » et
  « Réglages », avec les pages et l'ordre de la vue 011.5 (plus « Qui sommes-nous »), filtrés par rôle ; « Réglages »
  inclut « Mon compte ».
- **FR-002**: Le bas du menu DOIT proposer « Voir le site », la personne connectée et « Se déconnecter ».
- **FR-003**: Le choix réduit ou déplié DOIT être mémorisé sur l'appareil ; à 1300 px ou moins, le menu DOIT être
  réduit d'office, sans écraser ce choix.
- **FR-004**: Les pastilles DOIVENT se mettre à jour après chaque action, sans recharger la page.

**Tableau de bord (SPEC-011.4)**

- **FR-005**: L'en-tête DOIT montrer le titre, la date du jour, la recherche et les trois raccourcis.
- **FR-006**: La recherche DOIT porter sur les actions, actualités et membres que le rôle peut voir, ignorer majuscules
  et accents, et se limiter à six résultats avec le compte des autres.
- **FR-007**: Les quatre repères DOIVENT être calculés par le serveur et égaux à ceux des vues ouvertes.
- **FR-008**: « À faire » DOIT suivre cet ordre : dépenses à valider, mois à clôturer, messages à traiter, brouillons à
  publier, cotisations à relancer, cartes à générer, numéros Bankily et Masrvi à ajouter, chiffres du constat à
  confirmer, actions à traduire. Les éléments déjà signalés aujourd'hui et absents de ce tableau (autres paramètres à
  compléter, dépenses rejetées, contenus non traduits autres que les actions) DOIVENT rester signalés, après le plus
  proche de leur nature.
- **FR-009**: « Où est l'argent » DOIT donner le solde de chaque compte ; « Activité de l'équipe » les quatre dernières
  activités de la portée du rôle, avec « Tout le journal » pour l'administrateur.
- **FR-010**: Aucun montant, membre ou paramètre ne DOIT être envoyé à un rôle qui n'y a pas droit.
- **FR-011**: La vue DOIT se charger avec une seule requête (la recherche, à la frappe, mise à part), en moins de 1 s.

**Journal (SPEC-011.1)**

- **FR-012**: Sur ordinateur, le journal DOIT suivre la SPEC 011.2 (onglets, recherche « Nom, montant, n° de carte… »,
  filtres « Personne », « Domaine », « Période », tri, sélection, pagination, exports Excel et PDF) et proposer les
  colonnes « Quand », « Personne », « Action », « Détail », « Domaine ».
- **FR-013**: La fiche DOIT montrer personne, action, date, « Avant » et « Après » pour une modification, « Élément »,
  « Domaine », « Personne », la mention « Une ligne du journal ne peut être ni modifiée ni supprimée. », « Fermer » et
  « Voir dans {vue} ».
- **FR-014**: L'en-tête DOIT rappeler la conservation réellement appliquée et l'accès réservé aux administrateurs.
- **FR-015**: Tout export DOIT être inscrit au journal ; aucune ligne ne DOIT pouvoir être modifiée ou supprimée.

### Key Entities

- **Tâche à faire** (calculée) : nature, nombre, détail, destination, rang d'urgence.
- **Résultat de recherche** (calculé) : titre, type, destination.
- **Activité** (existante) : inchangée.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Toute page du backoffice autorisée s'atteint en deux clics au plus depuis le menu.
- **SC-002**: Le tableau de bord s'affiche en moins de 1 s ; 100 % des tâches ouvrent la vue où elles se traitent.
- **SC-003**: Un membre ou une action se trouve depuis le tableau de bord en moins de 10 secondes.
- **SC-004**: 100 % des demandes d'un rôle non autorisé sont refusées ou vides.
- **SC-005**: Chaque scénario ci-dessus est couvert par un test ; aucune régression des parcours mobiles.

## Assumptions

- Les modules de caisse, clôture, cotisations et cartes (SPEC 013, 013.3, 014, 021) fournissent les données des
  nouvelles tâches et des repères.
- « Membres actifs », « à jour » et « en retard ou partiels » gardent les définitions de la SPEC 014.
- Dépendances livrées : 011.2 (PR #91), 011.3 (PR #92).
- Hors périmètre : ajouts au téléphone, autres vues PC (lots 031 à 037).
