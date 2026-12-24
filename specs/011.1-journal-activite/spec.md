# Feature Specification: Journal d'activité (enfant de la SPEC 011)

**Feature Branch**: `011.1-journal-activite`

**Created**: 2026-12-24

**Status**: En cours : tout est livré sauf T019, détail des opérations de caisse, qui attend la PR #66 (2026-12-24)

**Input**: User description: "docs/specs-input/011.1-journal-activite/spec-input.md (SPEC 011.1 — Journal d'activité,
enfant de la 011, priorité P2, dépend de la SPEC 011)"

**Spec parente** : SPEC 011 — Tableau de bord et journal d'activité (`specs/011-tableau-de-bord/`, US2 et FR-003). La
SPEC 011 a livré un premier écran « Journal d'activité » sans planche (`[À CONFIRMER]`) : liste paginée, filtres du /
au et par auteur, administrateurs seulement, conservation automatique. Les planches existent désormais : la présente
spec **remplace** la forme de cet écran, y ajoute le domaine, la recherche et l'export, et garantit qu'une modification
montre l'ancienne et la nouvelle valeur. Les règles d'accès et de conservation de la SPEC 011 restent inchangées.

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) ; même priorité, acceptées ensemble ; aucun défilement
horizontal de 360 à 1920 px.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Journal d'activité | `BO-Mobile-Journal` (depuis « Plus ») | `BO-PC-Journal` (menu latéral, groupe « Réglages ») |

Planches lues dans l'artifact de maquette (source primaire) le 2026-12-24.

Ce que montrent les planches :

- **Mobile** : en-tête blanc avec « Retour » (vers « Plus ») et le titre « Journal d'activité » ; dessous, trois listes
  de choix empilées : « Toutes les personnes », « Tous les domaines », « 30 derniers jours ». Une carte contient les
  activités groupées par jour (« Aujourd'hui », « Hier », « Lundi », « 28 sept. 2026 »). Chaque activité : initiales de
  la personne, prénom en gras suivi de l'action (« **Prénom** a changé un rôle »), détail (« Nom : Éditeur →
  Trésorier »), puis le moment et le domaine (« il y a 2 h · Utilisateurs », « 18:40 · Rapports »). Bas de page :
  « Conservé 24 mois. Réservé aux administrateurs. »
- **Desktop** : titre, sous-titre « Qui a fait quoi, et quand », bouton « Exporter » en en-tête. Une ligne de filtres :
  personne, domaine, période, puis le champ « Rechercher (nom, montant, n° de carte…) ». Un tableau à cinq colonnes :
  Quand, Qui (initiales et nom complet), Action, Détail, Domaine (pastille de couleur). Bas de page : « Conservé
  24 mois · réservé aux administrateurs · une modification montre l'ancienne et la nouvelle valeur. »

**Écarts voulus avec les planches** (à présenter à `verification-maquette`) :

- La planche mobile ne dessine ni la recherche ni l'export. Toute fonction devant être réalisable au téléphone
  (constitution, principe II), les deux y sont ajoutés.
- La mention « Conservé 24 mois » est complétée : l'activité financière est conservée plus longtemps (SPEC 011, FR-003).
- La planche nomme le membre dont la carte est révoquée ; seul son numéro est affiché (voir Clarifications).
- Les planches ne dessinent ni la pagination, ni le nombre de résultats, ni les états vide et erreur : repris de
  l'écran livré par la SPEC 011.

Les noms, montants et dates des planches sont des exemples ; rien n'en est recopié comme contenu.

## Clarifications

### Session 2026-12-24

Réponses prises par défaut d'après la constitution, les specs livrées et le code (déroulé autonome, CLAUDE.md) ;
réexaminables par le bureau.

- Q: Le journal nomme-t-il les membres du registre, comme l'exemple de la planche (« prénom et initiale · n° de
  carte ») ? → A: Non : numéro de membre seulement. Leurs données sont limitées au strict nécessaire et effaçables sur
  demande (SPEC 014, FR-007), or une activité financière est conservée jusqu'à 10 ans. Un texte libre saisi par
  l'équipe (libellé d'une opération, par exemple) est repris tel quel.
- Q: Un enregistrement qui change plusieurs champs crée-t-il une ou plusieurs activités ? → A: Une seule, avec tous les
  champs changés. Les cas déjà livrés autrement restent : une activité par paramètre modifié (SPEC 002) ; des activités
  distinctes pour la catégorie, la langue, le statut et l'exemption d'un membre, pour le recadrage et la description
  d'un média, et pour le traitement et la note d'un message.
- Q: Comment s'affiche une activité inscrite avant cette spec ? → A: Avec l'action en français et son domaine, comme les
  autres ; son libellé d'origine, inchangé, sert de détail.
- Q: Quelles sont les bornes exactes des périodes et de l'export ? → A: Les périodes comptent en jours de Nouakchott,
  aujourd'hui compris. L'export contient les activités correspondant aux filtres au moment où il est demandé, y compris
  celles arrivées depuis l'affichage de la liste.
- Q: Les tentatives de connexion échouées figurent-elles au journal ? → A: Non : seules les connexions réussies y sont
  inscrites (SPEC 001, FR-010) ; les échecs relèvent de la limitation de débit. Hors périmètre.

## User Scenarios & Testing *(mandatory)*

Les trois scénarios de la spec d'entrée (une seule story, P2) sont séparés en trois stories testables et livrables
indépendamment, dans l'ordre de valeur.

### User Story 1 - Savoir qui a fait quoi (Priority: P2, administrateur)

Un administrateur constate un changement inattendu (un rôle, un paramètre, le montant d'une opération). Il ouvre le
journal d'activité et lit, de la plus récente à la plus ancienne, qui a fait quoi, sur quoi et quand. Pour une
modification, il voit la valeur d'avant et celle d'après, sans devoir interroger l'équipe.

**Why this priority**: c'est la raison d'être du journal (constitution, principe VI : toute modification est tracée).
P2, car il aide à comprendre et à contrôler, sans bloquer le travail quotidien.

**Independent Test**: changer le rôle d'un utilisateur d'Éditeur à Trésorier, puis ouvrir le journal en 390 px et en
1440 px : la ligne apparaît en tête avec l'auteur du changement, « a changé un rôle », le nom de la personne,
« Éditeur → Trésorier », le domaine « Utilisateurs » et une date relative.

**Acceptance Scenarios**:

1. **Given** des activités de plusieurs personnes, **When** j'ouvre le journal, **Then** elles sont listées de la plus
   récente à la plus ancienne, chacune avec la personne, l'action, le détail, le domaine et la date relative.
2. **Given** un administrateur vient de changer le rôle d'un utilisateur, **When** j'ouvre le journal, **Then** la
   première ligne nomme l'utilisateur concerné, son ancien rôle et son nouveau rôle, en français.
3. **Given** une opération de caisse dont la catégorie et le montant ont été modifiés, **When** je lis sa ligne,
   **Then** le détail montre l'ancienne et la nouvelle valeur de chacun des deux champs, et aucun champ inchangé.
4. **Given** une modification d'une donnée sensible (adresse e-mail, mot de passe, donnée personnelle d'un membre),
   **When** je lis sa ligne, **Then** je vois que la donnée a changé, sans aucune de ses valeurs.
5. **Given** un téléphone, **When** j'ouvre le journal depuis « Plus », **Then** les activités sont groupées par jour
   (« Aujourd'hui », « Hier », jour de la semaine, puis date) ; **Given** un ordinateur, **Then** elles sont dans un
   tableau à cinq colonnes.
6. **Given** un éditeur, un trésorier ou un visiteur non connecté, **When** il demande le journal, **Then** la demande
   est refusée et l'entrée de menu ne lui est pas proposée.

---

### User Story 2 - Retrouver une activité précise (Priority: P2, administrateur)

L'administrateur cherche une activité particulière : tout ce qu'a fait une personne ce mois-ci, les changements de la
caisse, ou la révocation d'une carte dont il connaît le numéro. Il choisit une personne, un domaine ou une période, ou
tape un mot, et la liste se met à jour.

**Why this priority**: au bout de quelques semaines, la liste complète est trop longue pour être parcourue à l'œil.

**Independent Test**: avec des activités de deux personnes dans trois domaines et sur plus de 30 jours, appliquer chaque
filtre seul puis tous ensemble, et rechercher un numéro de carte ; vérifier que la liste et le nombre annoncé
correspondent exactement, en 390 px et en 1440 px.

**Acceptance Scenarios**:

1. **Given** le journal ouvert sans rien toucher, **Then** la période « 30 derniers jours » est appliquée, avec toutes
   les personnes et tous les domaines.
2. **Given** le journal ouvert, **When** je choisis une personne, un domaine ou une période, **Then** la liste ne
   contient que les activités correspondantes, le nombre d'activités est mis à jour et la première page s'affiche.
3. **Given** le journal ouvert, **When** je recherche un mot, **Then** seules restent les activités dont la personne,
   l'action ou le détail contient ce mot, sans tenir compte des majuscules ni des accents.
4. **Given** une dépense de 8 500 MRU, **When** je recherche « 8500 » ou « 8 500 », **Then** son activité est trouvée.
5. **Given** plusieurs filtres et une recherche, **Then** ils se cumulent ; **When** je les retire, **Then** la liste
   revient à son état d'ouverture.
6. **Given** des filtres sans résultat, **Then** le message « Aucune activité pour ces filtres. » s'affiche avec un
   moyen de réinitialiser les filtres.

---

### User Story 3 - Exporter le journal (Priority: P2, administrateur)

Pour une réunion du bureau ou un contrôle, l'administrateur exporte les activités affichées par ses filtres dans un
fichier qu'il ouvre dans un tableur. L'export laisse lui-même une trace au journal.

**Why this priority**: permet de partager ou d'archiver une preuve hors du backoffice ; dépend des filtres (US2) pour
être vraiment utile.

**Independent Test**: filtrer sur un domaine et une période comptant plus d'une page, toucher « Exporter » en 390 px
puis en 1440 px ; ouvrir le fichier : il contient exactement les activités filtrées, toutes pages comprises ; l'export
apparaît en tête du journal.

**Acceptance Scenarios**:

1. **Given** des filtres actifs, **When** je touche « Exporter », **Then** je télécharge un fichier CSV contenant toutes
   les activités filtrées (pas seulement la page affichée), de la plus récente à la plus ancienne, avec : date et heure
   exactes, personne, action, détail, domaine.
2. **Given** un export réussi, **When** je consulte le journal, **Then** une nouvelle activité indique qui a exporté le
   journal, quand, et combien de lignes ; elle ne figure pas dans le fichier qui vient d'être produit.
3. **Given** un éditeur, un trésorier ou un visiteur non connecté, **When** il demande l'export, **Then** la demande est
   refusée et rien n'est inscrit comme exporté.
4. **Given** un détail contenant de l'arabe, des accents ou un texte commençant par « = », **When** j'ouvre le fichier
   dans un tableur, **Then** le texte est lisible et n'est jamais exécuté comme une formule.

---

### Edge Cases

- **Entrées antérieures à cette spec** : elles n'ont pas toujours l'ancienne valeur (« Rôle changé en … »). Leur libellé
  enregistré est affiché tel quel, comme détail ; aucune valeur n'est reconstituée ni devinée.
- **Modification sans changement réel** : si rien n'a changé, le détail ne montre aucune valeur « avant → après »
  inventée ; un champ remis à la même valeur n'est pas cité.
- **Champ vidé ou rempli** : la valeur absente s'affiche « (vide) », comme pour les paramètres (SPEC 002).
- **Texte long** (description, article, présentation) : le détail nomme les champs et la langue modifiés, sans recopier
  les textes ; le contenu des versions d'une action se lit dans son historique (SPEC 006.2).
- **Beaucoup de champs modifiés** : tous sont conservés ; la ligne passe à la ligne sans être tronquée ni provoquer de
  défilement horizontal.
- **Activité automatique** (purge des messages, nettoyage des médias) : sans personne ; la ligne porte le libellé
  d'auteur déjà utilisé par la SPEC 011 et le filtre « Personne » permet de les isoler. Une publication programmée
  reste attribuée à la personne qui l'a programmée.
- **Compte désactivé** : son nom reste affiché et filtrable.
- **Personne renommée** : toutes ses activités portent son nom actuel ; le renommage est lui-même au journal.
- **Membre supprimé ou anonymisé** (SPEC 014) : aucune activité rédigée par le système ne permet de retrouver son nom.
- **Nom saisi dans un texte libre** (libellé d'une opération) : il est repris tel quel ; le système ne peut pas le
  reconnaître.
- **Activité d'un type encore inconnu** (module futur) : elle apparaît avec le domaine « Autre », jamais masquée.
- **Période personnalisée inversée** (début après la fin) : message clair ; la liste précédente reste affichée.
- **Changement de jour** : les jours et périodes sont ceux de Nouakchott, quel que soit le réglage de l'appareil.
- **Même jour réparti sur deux pages (mobile)** : l'intitulé du jour est répété en tête de la page suivante.
- **Nouvelle activité pendant la consultation** : elle n'apparaît qu'au rechargement, à un changement de filtre ou de
  page ; la liste ne bouge pas sous les doigts.
- **Export sans aucune ligne** : « Exporter » est indisponible tant que la liste filtrée est vide.
- **Échec du chargement ou de l'export** (réseau) : message d'erreur et possibilité de réessayer ; les filtres sont
  conservés ; aucun fichier partiel n'est présenté comme complet.
- **Session expirée pendant la consultation** : retour à la connexion, comme sur les autres écrans.

## Requirements *(mandatory)*

### Functional Requirements

**Accès**

- **FR-001** : Le journal DOIT être réservé aux administrateurs : consultation, liste des personnes et export. Tout
  autre rôle et tout visiteur non connecté DOIVENT être refusés par le serveur, et l'entrée de menu ne DOIT pas leur
  être proposée.

**Contenu d'une activité**

- **FR-002** : Une modification DOIT montrer l'ancienne et la nouvelle valeur de chaque champ réellement changé, sous la
  forme « champ : ancienne → nouvelle ». Cela vaut pour les valeurs courtes : rôle et statut d'un compte, paramètres,
  opérations, comptes et catégories de caisse, barème et catégories de cotisation, subventions, dates, montants,
  statuts, noms et titres courts. Un enregistrement DOIT créer une seule activité portant tous les champs changés, sauf
  là où des activités distinctes sont déjà livrées (liste dans les Clarifications). Un enregistrement sans aucun
  changement ne DOIT pas créer d'activité « fiche modifiée » pour un membre.
- **FR-003** : Chaque activité DOIT afficher : la personne, l'action sous forme de phrase courte en français (« a changé
  un rôle », « a publié une action »), le détail (l'objet concerné et, s'il y a lieu, les valeurs), le domaine et le
  moment. Aucun code technique ne DOIT être affiché.
- **FR-004** : Un changement de rôle ou de statut d'un compte DOIT nommer la personne concernée ; un changement de rôle
  DOIT utiliser les noms français des rôles.
- **FR-005** : Le détail ne DOIT jamais contenir : adresse e-mail, mot de passe, lien ou jeton, contenu ou expéditeur
  d'un message, contenu d'un justificatif, nom, téléphone ou autre donnée personnelle d'un membre, bénéficiaire d'une
  opération. Pour ces données, seul le fait du changement est indiqué (« Téléphone modifié »). La règle porte sur ce que
  le système rédige ; un texte libre saisi par l'équipe est repris tel quel.
- **FR-006** : Une activité portant sur un membre ou sa carte DOIT le désigner par son numéro de membre quand il en a
  un, sinon par « un membre » ; jamais par son nom.
- **FR-007** : Pour un texte long ou une image, le détail DOIT nommer le champ et la langue modifiés, sans recopier
  l'ancien ni le nouveau contenu.
- **FR-008** : Les activités inscrites avant cette spec DOIVENT rester consultables, avec l'action en français, le
  domaine et, comme détail, leur libellé d'origine, sans modification ni valeur reconstituée. Un code technique déjà
  présent dans un tel libellé y reste (seule exception à FR-003). Aucune activité ne DOIT pouvoir être modifiée ou
  supprimée depuis le journal.
- **FR-009** : Chaque activité DOIT appartenir à un et un seul domaine :

  | Domaine | Activités concernées |
  |---|---|
  | Contenu | actions, actualités, accroche, constat et résultats, qui sommes-nous, bureau, partenaires, publics, médias |
  | Messages | traitement, note, suppression, purge et export des messages |
  | Caisse | opérations, comptes, catégories, export de la caisse |
  | Membres | registre, cotisations, barème, exemptions, export des cotisations et des données d'un membre |
  | Cartes | émission, réémission, révocation, impression de cartes |
  | Rapports | bilans, subventions, transparence, exports de rapports, export du journal d'activité |
  | Utilisateurs | invitations, rôles, activation et désactivation, nom du compte, fermeture des sessions |
  | Paramètres | paramètres du site |
  | Connexion | connexions, changement et réinitialisation du mot de passe |
  | Autre | tout type non prévu ci-dessus |

- **FR-010** : Une connexion DOIT indiquer la méthode (mot de passe ou lien e-mail) et, quand il est connu, le type
  d'appareil déjà montré dans « Mon compte » (SPEC 001.2). Ni adresse IP ni identifiant d'appareil ne DOIT être
  enregistré ou affiché.

**Consultation**

- **FR-011** : Les activités DOIVENT être listées de la plus récente à la plus ancienne, par pages de 50, avec le nombre
  total d'activités correspondant aux filtres et un passage à la page précédente ou suivante.
- **FR-012** : Les moments DOIVENT suivre la SPEC 011 (FR-004), précisés par l'heure comme sur les planches : « il y a
  12 min », « il y a 2 h » le jour même ; « hier à 18:40 » ; « lundi à 09:12 » jusqu'à 6 jours ; puis « 28 sept. 2026 à
  16:02 ». Sur mobile, sous un intitulé de jour antérieur à aujourd'hui, l'heure seule suffit.
- **FR-013** : Sur mobile, les activités DOIVENT être groupées par jour dans une carte ; sur desktop, présentées dans un
  tableau « Quand, Qui, Action, Détail, Domaine ». La bascule se fait à 1024 px.
- **FR-014** : L'écran DOIT rappeler les durées de conservation réellement appliquées (activité courante et activité
  financière), que le journal est réservé aux administrateurs et qu'une modification montre l'ancienne et la nouvelle
  valeur.

**Filtres et recherche**

- **FR-015** : L'administrateur DOIT pouvoir filtrer par personne (toute personne présente dans le journal, comptes
  désactivés compris, et les activités automatiques), par domaine et par période. Les filtres et la recherche se
  cumulent ; tout changement ramène à la première page.
- **FR-016** : Les périodes proposées DOIVENT être : 7 derniers jours, 30 derniers jours (choix par défaut), 3 derniers
  mois, 12 derniers mois, tout le journal, et une période personnalisée (du / au, jours inclus). Elles DOIVENT être
  comptées en jours de Nouakchott, aujourd'hui compris : « 7 derniers jours » couvre aujourd'hui et les 6 jours
  précédents ; « 3 derniers mois » commence le même jour du mois, trois mois plus tôt.
- **FR-017** : La recherche DOIT porter sur la personne, l'action et le détail, ignorer majuscules et accents, trouver
  un montant écrit avec ou sans espaces, et accepter l'arabe. Si plusieurs mots sont saisis, tous DOIVENT être présents.
- **FR-018** : La recherche, les filtres et l'export DOIVENT être disponibles sur mobile comme sur desktop.
- **FR-019** : Un moyen de réinitialiser les filtres et la recherche DOIT être proposé dès que l'un d'eux diffère de
  l'état d'ouverture.

**Export**

- **FR-020** : « Exporter » DOIT produire un fichier CSV de toutes les activités correspondant aux filtres et à la
  recherche en cours au moment de la demande, avec la date et l'heure exactes (heure de Nouakchott), la personne,
  l'action, le détail et le domaine, dans le même format que les autres exports du backoffice (accents et arabe corrects
  dans un tableur, aucun texte interprété comme formule).
- **FR-021** : Chaque export du journal DOIT être inscrit au journal : personne, moment, nombre de lignes et filtres de
  domaine et de période utilisés. Le texte recherché ne DOIT pas y être recopié (il peut contenir un nom).
- **FR-022** : Pendant l'export, le bouton DOIT l'indiquer et empêcher un second envoi ; en cas d'échec, un message le
  signale et l'utilisateur peut réessayer.

**Accessibilité et formats**

- **FR-023** : L'écran DOIT être utilisable au clavier et au lecteur d'écran : tableau et groupes de jours annoncés
  comme tels, chaque filtre nommé, nombre de résultats annoncé après un changement, domaine compréhensible sans la
  couleur, initiales ignorées par le lecteur d'écran.
- **FR-024** : Les zones tactiles DOIVENT mesurer au moins 44 × 44 px sur mobile ; aucun défilement horizontal ne DOIT
  apparaître de 360 à 1920 px, même avec un détail long ; un texte arabe cité dans un détail DOIT s'afficher dans le bon
  sens d'écriture.

**Non-régression**

- **FR-025** : Le fil d'activité du tableau de bord (SPEC 011 : 10 dernières activités, portée par rôle, sans les
  connexions ; mêmes lignes, détail éventuellement complété), l'historique d'une opération de caisse (SPEC 013) et la
  conservation automatique DOIVENT continuer de fonctionner à l'identique ; un éditeur ou un trésorier ne DOIT voir dans
  son fil aucune information nouvelle hors de sa portée.

### Key Entities *(include if feature involves data)*

- **Activité** (existante, SPEC 001 / 011) : personne (ou aucune pour une activité automatique), action, objet concerné,
  libellé, date et heure. Elle gagne, pour les nouvelles modifications, la liste des changements. Jamais modifiée après
  coup ; supprimée seulement par la conservation automatique.
- **Changement** (nouveau) : champ concerné, ancienne valeur, nouvelle valeur ; ou seulement le champ, pour une donnée
  sensible, un texte long ou une image. Appartient à une activité.
- **Domaine** (nouveau, déduit, non saisi) : regroupement d'activités pour la lecture et le filtre (FR-009).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** : Un administrateur retrouve qui a changé un rôle donné, et quel était l'ancien, en moins de 30 secondes à
  partir de l'accueil du backoffice, sur mobile comme sur ordinateur.
- **SC-002** : 100 % des modifications de valeurs courtes faites après la mise en service (rôles, paramètres, caisse,
  barème, subventions) montrent l'ancienne et la nouvelle valeur.
- **SC-003** : 0 adresse e-mail, 0 nom de membre et 0 contenu de message dans ce que le système rédige (activités et
  exports), vérifié sur chaque type d'activité.
- **SC-004** : Avec 24 mois d'activité (50 000 lignes), l'ouverture du journal, un changement de filtre ou une recherche
  affiche le résultat en moins de 2 secondes sur mobile.
- **SC-005** : Le fichier exporté contient exactement les activités correspondant aux filtres au moment de la demande
  (le nombre affiché, si aucune activité n'est survenue entre-temps), et 100 % des exports réussis laissent une activité
  au journal.
- **SC-006** : 100 % des demandes de consultation ou d'export d'un non-administrateur sont refusées.
- **SC-007** : 100 % des types d'activité existants ont un domaine autre que « Autre » et une action en français
  lisible.
- **SC-008** : Score d'accessibilité automatisé ≥ 95 et aucun défilement horizontal de 360 à 1920 px ; les scénarios des
  trois stories passent en format mobile ET desktop.

## Assumptions

Choix par défaut, réexaminables au `/speckit-clarify` ou par le bureau.

- **Existant réutilisé** : le journal, sa conservation, l'accès réservé et l'écran « Journal d'activité » sont livrés
  par la SPEC 011 ; cette spec les étend sans créer un second journal.
- **Ce qui manque aujourd'hui** : les paramètres, la correction du barème et la catégorie d'un membre indiquent déjà
  l'ancienne et la nouvelle valeur. Les changements de rôle et de statut d'un compte (qui ne nomment pas non plus la
  personne), les modifications de comptes et de catégories de caisse, de subventions et la mise à jour du barème ne le
  font pas. Les compléter fait partie de cette spec, au-delà du seul écran.
- **Opérations de caisse** : la SPEC 013.1 enregistre déjà les changements d'une opération (ancienne et nouvelle
  valeur) pour le détail de l'opération. Le journal en garde une copie, pour que la recherche et l'export les trouvent
  (décision au plan, 2026-12-24). Il cite un changement de bénéficiaire sans ses valeurs, qui restent visibles dans le
  détail de l'opération.
- **Domaines** : les planches en montrent six (Caisse, Utilisateurs, Contenu, Rapports, Cartes, Connexion). Membres,
  Messages, Paramètres et Autre sont ajoutés pour couvrir toutes les activités existantes.
- **Conservation** : 24 mois pour l'activité courante ; 10 ans pour l'activité financière, durée toujours
  `[À CONFIRMER]` par le bureau (SPEC 011, FR-003).
- **Consultation du journal** : seuls les exports y sont inscrits, pas l'ouverture de l'écran.
- **Affichage non mémorisé** : le journal s'ouvre toujours sur les 30 derniers jours, sans filtre retenu d'une visite à
  l'autre.
- **Interface en français**, comme tout le backoffice ; seuls les contenus cités peuvent être en arabe.
- **Hors périmètre** : annuler une modification depuis le journal, ouvrir l'objet depuis une ligne, alertes sur une
  activité, tentatives de connexion échouées, export Excel ou PDF du journal, ouverture du journal à d'autres rôles.

## Dependencies

- SPEC 011 (journal, fil d'activité, conservation), SPEC 001, 001.2 et 001.3 (comptes, rôles, appareils), SPEC 016 / 017
  (coque mobile et desktop).
- Modules dont les activités sont complétées : SPEC 001.3 (rôles et statuts), 013 (caisse), 014 (membres), 015
  (subventions), et les contenus (SPEC 004 à 007, 010) pour les champs modifiés.
- **SPEC 013.1** (détail d'une opération, PR ouverte, non fusionnée au 2026-12-24) : fournit les valeurs avant / après
  des opérations. Seul le scénario 3 de l'US1 en dépend : le reste peut être réalisé avant sa fusion, mais la présente
  spec n'est pas finie sans lui.
