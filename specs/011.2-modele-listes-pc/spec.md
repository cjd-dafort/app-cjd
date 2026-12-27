# Feature Specification: Modèle commun des listes sur ordinateur

**Feature Branch**: `011.2-modele-listes-pc`

**Created**: 2026-12-27

**Status**: Clarifiée

**Input**: `docs/specs-input/011.2-modele-listes-pc/spec-input.md` (enfant de la SPEC 011, US4 ; spec transverse ; priorité P1 ; dépend de la SPEC 001).

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Liste sans fiche ouverte | listes en cartes, défilement vertical : `BO-Mobile-Caisse`, `BO-Mobile-Registre` (inchangées) | `BO-PC-Caisse`, `BO-PC-Registre`, `BO-PC-Journal` |
| Liste avec fiche ouverte à droite | la fiche est un écran à part (inchangé) | `BO-PC-Validation`, `BO-PC-Cartes`, `BO-PC-Bureau-Membre` |
| Menu réduit | — | `BO-PC-Caisse-Reduit` |

Les noms, montants et dates dessinés sont des exemples, jamais recopiés comme contenu.

**Sans planche** `[À CONFIRMER]` : chargement, échec de chargement et liste sans aucune donnée.

## Périmètre

Cette spec livre le **modèle** (tableau, onglets, recherche, filtres, pagination, fiche, sélection, exports) et l'applique à
une **première liste, la Caisse**, celle du test indépendant. Les autres listes l'adoptent dans leur lot, qui ne redéfinit
aucune de ces règles :

| Liste | Lot |
|---|---|
| Journal d'activité (011.1) | 030 |
| Utilisateurs (001.3) | 031 |
| Actions (006.1), Actualités (010.3) | 032 |
| Bureau (007.3), Partenaires (007.2) | 033 |
| Messages (009.1) | 034 |
| Caisse (013.6) | **cette spec**, puis 035 pour le reste de la vue |
| Registre (014.1), Cotisations (014.5), Cartes (021.3) | 036 |

**Hors périmètre** : le reste de la vue Caisse (indicateurs, bandeau de clôture, contenu redessiné de la fiche,
« Justificatifs PDF »), l'annulation pendant 8 secondes et la saisie protégée (SPEC 011.3), le déplacement des lignes à la
poignée (lots 032 et 033), les listes au téléphone.

## Clarifications

### Session 2026-12-27

Règle donnée par le porteur de projet : la version la plus récente de la maquette fait foi, y compris sur une décision antérieure.

Réponses déduites des sources du projet :

- Q: Cette spec convertit-elle les 11 listes ? → A: Non : le modèle et la Caisse. Les lots 030 à 037 convertissent les autres (leur FR-002 renvoie à cette spec).
- Q: La fiche à droite remplace-t-elle la page entière et le panneau « À valider » décidés dans la SPEC 013 (2026-12-04) ? → A (confirmé par le porteur de projet, 2026-12-27) : Oui, sur ordinateur, pour consulter et décider depuis la liste : les planches du 2026-12-27 (`BO-PC-Caisse`, `BO-PC-Validation`) et la spec fonctionnelle v1.9 sont plus récentes. L'onglet « À valider » remplace le panneau. La page entière d'une opération reste accessible par son adresse et depuis la fiche ; les saisies restent en page entière.
- Q: Que devient le « Solde du mois » affiché au pied du journal (SPEC 013, FR-019) ? → A: Il reste affiché, au-dessus de la liste, avec la même règle de calcul ; le pied est réservé à la pagination. Le lot 035 le placera dans les indicateurs.
- Q: Comment trancher les écarts relevés à la revue de maquette ? → A (porteur de projet, 2026-12-27) : suivre la maquette : date « JJ/MM » (date complète au survol et dans les exports), « Solde du mois » sans période choisie, carte en pleine hauteur sur un onglet ou un filtre court, indicateurs compacts sur écran bas, frise sans résultat.
- Q: Une validation groupée peut-elle partir au premier clic ? → A: Non : tant que l'annulation pendant 8 secondes (SPEC 011.3) n'est pas livrée, une confirmation indique le nombre et le total des dépenses à valider.
- Q: Combien de lignes un export peut-il contenir ? → A: 10 000 au plus (plafond déjà en place pour les messages). Au-delà, l'export est refusé et invite à filtrer ; aucun fichier incomplet n'est produit.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Trouver une ligne sans faire défiler la page (Priority: P1)

Le trésorier ouvre la Caisse sur son ordinateur et retrouve une opération par un onglet, la recherche, un filtre, un tri
ou la pagination, sans que la page défile.

**Why this priority**: c'est la base de toutes les listes ; les lots 030 à 037 en dépendent.

**Independent Test**: sur un écran de 1366 × 768, ouvrir la Caisse avec 52 opérations ; la page ne défile pas, le tableau
affiche autant de lignes que la hauteur le permet et la pagination mène à toutes les autres.

**Acceptance Scenarios**:

1. **Given** une liste, **When** je l'ouvre, **Then** je vois, toujours à la même place, les onglets rapides avec leur nombre, « Exporter », la recherche, les filtres, le tableau et la pagination.
2. **Given** « Auto », choisi par défaut, **When** la hauteur de la fenêtre change, **Then** le nombre de lignes s'adapte et le choix l'indique (« Auto (8) ») ; je peux aussi choisir 10, 25 ou 50 lignes.
3. **Given** un nombre fixe de lignes plus grand que la place disponible, **When** la page s'affiche, **Then** seul le tableau défile, ses titres de colonnes restent visibles et la page ne défile pas.
4. **Given** une liste, **When** je clique sur un titre de colonne, **Then** tout le résultat est trié par ordre croissant et la page 1 s'affiche ; un second clic inverse l'ordre, et le sens est visible et annoncé.
5. **Given** une opération « Craies pour l'été », **When** je cherche « ETE », **Then** elle est trouvée : accents et majuscules sont ignorés.
6. **Given** une recherche ou des filtres, **When** le résultat change, **Then** les nombres des onglets et le total suivent, la page 1 s'affiche et « Effacer » apparaît.
7. **Given** aucun résultat, **When** la liste s'affiche, **Then** je lis « Aucun résultat pour ces filtres » et « Modifiez la recherche ou effacez les filtres pour revoir la liste. » ; « Effacer les filtres » rétablit la liste complète.
8. **Given** 52 lignes affichées par 10, **When** je parcours les pages, **Then** le pied indique « 1 à 10 sur 52 » et propose première, précédente, numéros, suivante et dernière page ; les boutons sans effet sont désactivés.

---

### User Story 2 - Consulter et agir dans la fiche (Priority: P1)

Le trésorier ouvre une opération à droite de la liste, passe à la suivante, puis revient où il en était.

**Why this priority**: consulter une ligne sans perdre sa place est l'usage le plus fréquent après la recherche.

**Independent Test**: ouvrir une opération, aller à la suivante jusqu'à changer de page, fermer ; le focus est sur la
ligne de la dernière opération consultée.

**Acceptance Scenarios**:

1. **Given** une liste, **When** je clique sur une ligne, **Then** sa fiche s'ouvre à droite, la ligne reste repérée et les colonnes secondaires se masquent si la place manque.
2. **Given** une fiche ouverte, **When** j'utilise « Ligne précédente » ou « Ligne suivante », **Then** la fiche suit l'ordre de la liste et la page du tableau suit ; au début et à la fin du résultat, le bouton sans effet est désactivé.
3. **Given** une fiche ouverte, **When** je la ferme par son bouton ou par Échap, **Then** le focus clavier revient sur sa ligne.
4. **Given** une fiche ouverte, **When** je regarde l'écran, **Then** il n'a qu'un seul bouton principal doré, dans la fiche ; celui de l'en-tête devient un bouton ordinaire.

---

### User Story 3 - Agir sur plusieurs lignes (Priority: P2)

L'administrateur coche plusieurs dépenses et les valide en une fois.

**Why this priority**: gain de temps réel, mais chaque action reste possible ligne par ligne.

**Independent Test**: cocher trois opérations dont deux dépenses à valider saisies par une autre personne, choisir
« Valider » ; seules ces deux-là changent.

**Acceptance Scenarios**:

1. **Given** des lignes cochées, **When** la sélection n'est pas vide, **Then** une barre remplace la recherche et les filtres : « {n} lignes sélectionnées » (« 1 ligne sélectionnée »), les actions possibles et « Annuler la sélection ».
2. **Given** toutes les lignes de la page cochées et d'autres pages, **When** je choisis « Sélectionner les {n} », **Then** tout le résultat filtré est sélectionné.
3. **Given** une sélection, **When** je change de page ou de tri, **Then** elle est conservée ; **When** je change d'onglet ou de filtre, **Then** elle est vidée ; **When** je change la recherche, **Then** seules les lignes cochées encore présentes dans le résultat sont comptées, traitées et exportées.
4. **Given** une sélection mixte, **When** l'administrateur choisit « Valider » puis confirme le nombre et le total annoncés, **Then** seules les dépenses à valider qu'il n'a pas saisies changent et un message en donne le nombre ; celles qui rendraient le solde du compte négatif restent à valider et le message le dit.
5. **Given** aucune ligne concernée, **When** je lance l'action, **Then** un message l'explique (« Aucune dépense à valider dans la sélection ») et rien ne change.

---

### User Story 4 - Exporter la liste (Priority: P2)

Le trésorier exporte les opérations filtrées, dans un classeur ou pour les imprimer.

**Why this priority**: sert aux réunions et à l'archivage ; un export existe déjà.

**Independent Test**: filtrer les dépenses, exporter en Excel puis en PDF ; les deux fichiers contiennent exactement les
lignes filtrées et le journal compte deux exports.

**Acceptance Scenarios**:

1. **Given** aucune sélection, **When** j'ouvre « Exporter », **Then** le menu propose « Excel (.xlsx) » et « PDF à imprimer » et annonce « {n} lignes, filtres compris ».
2. **Given** une sélection, **When** j'ouvre « Exporter », **Then** le menu annonce « {n} lignes sélectionnées » et le fichier ne contient qu'elles.
3. **Given** un export, **When** le fichier est prêt, **Then** il contient toutes les lignes annoncées, pas seulement la page affichée, dans l'ordre de la liste.
4. **Given** un export réussi, **When** un administrateur ouvre le journal, **Then** il y lit qui a exporté, quelle liste, quel format, combien de lignes et quand.

### Edge Cases

- Liste courte : si toute la liste tient à l'écran, la carte s'ajuste au nombre de lignes. Un onglet, une recherche ou un filtre qui donne peu de lignes laisse la carte en pleine hauteur, pagination en bas.
- Liste sans aucune donnée : un message le dit, distinct de « Aucun résultat pour ces filtres », sans « Effacer les filtres ».
- Fenêtre très basse : au moins 3 lignes en « Auto ».
- Fenêtre étroite : les colonnes secondaires se masquent d'abord ; sous 1180 px, la fiche passe au-dessus du tableau. Le menu latéral reste comme la personne l'a laissé (SPEC 026).
- Colonnes secondaires masquées quand la place manque : leur contenu reste dans la fiche.
- Libellé trop long : coupé dans le tableau, entier dans la fiche.
- Page devenue inexistante (lignes disparues) : la dernière page existante s'affiche.
- Ligne ouverte qui ne correspond plus aux filtres après une action : la fiche se ferme et le focus revient au tableau.
- Réponses reçues dans le désordre pendant la frappe : seul le résultat de la dernière recherche s'affiche.
- Échec de chargement ou d'export : un message le dit, les filtres et la sélection sont conservés et l'on peut réessayer.
- Ligne modifiée par une autre personne avant une action groupée : elle est ignorée et comptée comme non traitée.
- Plus de 500 dépenses à valider en une fois : refus avec un message, rien ne change.
- Plus de 10 000 lignes à exporter : refus avec « Filtrez la liste », aucun fichier incomplet.
- Retour à la liste depuis une page entière : onglet, filtres, tri et page sont retrouvés.
- Texte commençant par un signe de formule : écrit comme du texte dans le classeur.
- Recherche contenant `%`, `_` ou une apostrophe : cherchée telle quelle.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Toutes les listes du backoffice sur ordinateur DOIVENT utiliser le même modèle ; chaque liste ne définit que ses colonnes, onglets, filtres, actions et le contenu de sa fiche. Cette spec l'applique à la Caisse ; les autres listes l'adoptent dans leur lot.
- **FR-002**: Une page de liste NE DOIT PAS défiler entre 1180 × 760 et 1920 × 1080, fiche ouverte ou non, menu réduit ou déplié (NFR-08) ; aucun défilement horizontal de page de 360 à 1920 px.
- **FR-003**: Le tri, les filtres, la recherche, la page et les nombres des onglets DOIVENT porter sur tout le résultat, pas sur les seules lignes affichées.
- **FR-004**: Le tri DOIT être stable : à valeur égale, l'ordre ne change pas d'une page à l'autre et aucune ligne n'est répétée ni omise.
- **FR-005**: Un écran DOIT avoir un seul bouton principal doré : dans l'en-tête, ou dans la fiche quand elle est ouverte.
- **FR-006**: Le nombre de lignes choisi (« Auto », 10, 25 ou 50) DOIT s'appliquer à la liste affichée ; « Auto » est le choix par défaut.
- **FR-007**: Une action groupée DOIT vérifier les droits et l'état de chaque ligne au moment de l'action, comme l'action individuelle ; personne NE DOIT pouvoir valider une dépense qu'il a saisie.
- **FR-008**: Tout export DOIT être inscrit au journal (SPEC 011.1) avec l'auteur, la liste, le format et le nombre de lignes, sans recopier les données exportées ni le texte recherché.
- **FR-009**: L'export DOIT être réservé aux rôles autorisés pour la liste (Caisse : administrateur et trésorier) ; un éditeur est refusé (403), une requête sans session aussi (401). Le bouton est absent pour qui n'y a pas droit.
- **FR-010**: Toute la liste DOIT être utilisable au clavier et avec un lecteur d'écran : onglets aux flèches, tri annoncé, cases et boutons nommés, nombre de résultats annoncé après une recherche, focus visible.
- **FR-011**: Sur ordinateur, la fiche d'une opération DOIT offrir les mêmes informations et décisions que sa page entière (valider, refuser avec motif, modifier, annuler, justificatif), selon le rôle, et un lien vers cette page.
- **FR-012**: Le solde de la période filtrée (SPEC 013, FR-019) DOIT rester visible sur l'écran Caisse. Sur ordinateur, sans période choisie, c'est le « Solde du mois » en cours, avec les autres filtres.
- **FR-013**: Les listes au téléphone NE DOIVENT PAS régresser : cartes, défilement vertical, fiche en écran à part et export existant.

### Key Entities

- **Liste** : colonnes (dont secondaires), onglets, filtres, ordre par défaut, actions groupées, exports et rôles autorisés.
- **Résultat** : lignes de la page, total, nombre par onglet, tri et page courants.
- **Sélection** : lignes cochées une à une, ou tout le résultat filtré.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un même jeu de contrôles (tri, filtre, pagination, sélection, clavier) existe et la Caisse le réussit ; chacune des 11 listes du périmètre devra le réussir à la livraison de son lot.
- **SC-002**: Une page de liste est obtenue en moins de 500 ms pour 5 000 lignes, recherche et tri compris.
- **SC-003**: Aucun défilement de page à 1180 × 760, 1366 × 768, 1440 × 900 et 1920 × 1080, fiche fermée et ouverte.
- **SC-004**: Un trésorier retrouve une opération parmi 5 000 et ouvre sa fiche en moins de 20 secondes.
- **SC-005**: 100 % des exports testés contiennent exactement les lignes annoncées et figurent au journal.

## Assumptions

- **Périmètre** : le ticket demande de livrer cette spec avant les lots 030 à 037, et chaque lot dit que ses listes la suivent. On livre donc le modèle et une première liste ; les écrans des autres listes ne changent pas ici.
- Les « 11 listes » sont celles du tableau *Périmètre* ; la SPEC 015.3 (rapports) reprend le tableau sans être comptée.
- La spec d'entrée place la fiche au-dessus du tableau sous 1000 px, comme la planche. L'affichage téléphone commençant sous 1024 px, ce cas ne se présente pas aujourd'hui ; le seuil est donc porté à 1180 px : en dessous, à côté de la fiche, le tableau n'aurait plus la place d'afficher ses libellés.
- Sur ordinateur, Excel et PDF remplacent l'export CSV de la Caisse ; le téléphone garde le sien.
- L'ordre choisi, les filtres et le nombre de lignes ne sont pas mémorisés d'une visite à l'autre.
- L'ordre par défaut de la Caisse reste la plus récente en premier ; ses onglets sont « Toutes », « À valider », « Recettes », « Dépenses », « Transferts » et ses filtres « Période », « Compte », « Catégorie », « Statut » (SPEC 013.6).
- Au téléphone, la Caisse n'a ni recherche, ni tri, ni validation groupée, ni Excel ou PDF, comme sur sa planche (écart accepté par le porteur de projet, 2026-12-27) ; ces ajouts relèvent d'une spec mobile à dessiner.
- Un écart de caisse (SPEC 013.3), excédent ou manque, est écarté de la validation groupée et compté à part : il demande une décision individuelle.
- Le backoffice est en français ; le modèle accepte des contenus en arabe dans les cellules.

## Dependencies

- SPEC 001 (rôles), SPEC 011 et 011.1 (journal), SPEC 013 et 013.1 (caisse et détail d'une opération), SPEC 026 (menu réduit) : livrées.
- SPEC 011.3 (annulation, saisie protégée), non livrée : ne bloque pas cette spec.
