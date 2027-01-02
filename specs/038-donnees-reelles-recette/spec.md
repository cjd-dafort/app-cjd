# Feature Specification: Données réelles du club en recette

**Feature Branch**: `038-donnees-reelles-recette`

**Created**: 2027-01-01 · **Révisée**: 2027-01-02

**Status**: Draft

**Input**: User description: "Dans data/ se trouvent les données réelles du club ; parcours le dossier et crée un ticket avec Spec Kit pour intégrer les données sur la recette" (`docs/specs-input/038-donnees-reelles-recette/spec-input.md`)

**Écart assumé** : la SPEC 024 (US2-4, FR-010, SC-003) réserve la recette aux données de démonstration. Cette spec revient
sur ce choix, à la demande du développeur, pour les **membres, les cotisations et la caisse** seulement. Le reste de la
SPEC 024 (isolement, e-mails capturés, mot de passe, non-indexation) reste dû.

**Dépôt public** : aucun nom, téléphone ni montant réel ne figure dans cette spec. Les anomalies relevées sont décrites
sans identifier personne ; leur détail est tenu hors du dépôt.

## Clarifications

### Session 2027-01-02

Décisions de l'utilisateur :

- Q: Quels mois les versements couvrent-ils ? → A: Les mois à partir du mois d'adhésion, comme la colonne « Payé jusqu'à ».
- Q: Quelle date enregistrer pour les versements, absente des classeurs ? → A: Les dates et les justificatifs seront saisis
  à la main après l'import.
- Q: Quel compte pour les adhésions, les cotisations et les sorties ? → A: Masrvi pour tout.
- Q: Quelle catégorie pour les membres ? → A: « Membre actif » pour tous, à corriger ensuite à la main.
- Q: La recette doit-elle être servie en HTTPS avant le chargement ? → A: Non, HTTPS n'est pas requis pour la recette.
- Q: Faut-il la validation du bureau pour importer les données réelles ? → A: Non.

Conséquence déduite : une opération de caisse a toujours une date et ne se modifie plus une fois validée (SPEC 013). Un
versement repris porte donc une date provisoire signalée « Date à confirmer », complétée une seule fois (US5).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Retrouver les vrais membres, cotisations et comptes en recette (Priority: P1)

Le bureau ouvre le backoffice de la recette et y trouve ses membres, leurs cotisations et la caisse, tels que dans les
classeurs. Il peut juger l'outil sur des cas qu'il connaît avant la mise en production.

**Why this priority**: c'est la demande elle-même.

**Independent Test**: charger un jeu de classeurs fictifs de même structure, puis comparer le registre, le suivi des
cotisations et la caisse aux lignes « Total » des fichiers.

**Acceptance Scenarios**:

1. **Given** les quatre classeurs valides, **When** le développeur lance le chargement, **Then** chaque membre du fichier
   des adhésions apparaît une fois dans le registre, avec son numéro d'origine, son nom, son téléphone et sa date
   d'adhésion.
2. **Given** un membre qui a des versements, **When** le trésorier ouvre « Cotisations », **Then** le total encaissé pour
   ce membre est celui du classeur et les mois couverts suivent la règle de FR-008.
3. **Given** les classeurs chargés, **When** le trésorier ouvre « Caisse », **Then** il voit les adhésions, les
   cotisations, les autres entrées et les sorties, chacune avec son montant, sa catégorie et, si le fichier la donne, sa
   date.
4. **Given** le chargement terminé, **When** on compare les totaux à ceux des classeurs, **Then** ils sont égaux, fichier
   par fichier.
5. **Given** le chargement terminé, **When** on parcourt le registre, les cotisations, la caisse et les rapports, **Then**
   aucun membre, compte ou mouvement de démonstration n'y est mélangé aux données réelles.

---

### User Story 2 - Protéger les données personnelles (Priority: P1)

Les noms, téléphones et versements des membres ne sont visibles que des personnes autorisées, pendant le transport, le
chargement et la consultation.

**Why this priority**: le dépôt est public ; une donnée qui y entre ne s'en efface pas simplement.

**Independent Test**: lancer le chargement en production (refusé), puis chercher les valeurs des classeurs fictifs dans le dépôt, les versions publiées et les journaux : aucune occurrence.

**Acceptance Scenarios**:

1. **Given** l'environnement de production, **When** le chargement est lancé, **Then** il est refusé avec un message qui
   en donne la raison.
2. **Given** les classeurs dans `data/`, **When** le développeur prépare un commit, **Then** ils n'y entrent pas.
3. **Given** un chargement réussi ou en échec, **When** on lit les journaux, **Then** ils citent le fichier, la ligne et
   la règle en cause, jamais un nom, un téléphone ou un montant.
4. **Given** un chargement réussi, **When** il se termine, **Then** aucune copie des classeurs ne reste sur le serveur.
5. **Given** un visiteur sans compte du backoffice, **When** il parcourt le site public de la recette, **Then** il ne voit
   aucune donnée issue des classeurs.

---

### User Story 3 - Contrôler les fichiers avant de charger (Priority: P1)

Le développeur lance d'abord un contrôle à blanc. Il obtient la liste des anomalies à faire trancher par le bureau, sans
que rien ne soit modifié.

**Why this priority**: les classeurs, tenus à la main, contiennent déjà des anomalies. Une opération de caisse validée ne
se supprime pas : mieux vaut les voir avant.

**Independent Test**: contrôler un classeur fictif qui contient chaque anomalie des « Edge Cases » : toutes sont
signalées et la base est inchangée.

**Acceptance Scenarios**:

1. **Given** les classeurs, **When** je lance le contrôle, **Then** j'obtiens le nombre de lignes lues, les totaux
   recalculés, l'écart avec les lignes « Total » et la liste des anomalies, bloquantes ou non.
2. **Given** une anomalie bloquante, **When** je lance le chargement, **Then** rien n'est chargé.
3. **Given** une anomalie non bloquante, **When** je lance le chargement, **Then** la donnée est chargée telle quelle ou
   avec un repère `[À CONFIRMER]`, et le rapport le mentionne.

---

### User Story 4 - Recharger après une remise à zéro ou un fichier corrigé (Priority: P2)

Le bureau corrige un classeur ; le développeur remet la recette à zéro et recharge les données réelles.

**Why this priority**: les anomalies imposeront au moins une correction, mais un premier chargement a déjà de la valeur.

**Independent Test**: charger, remettre à zéro, recharger : mêmes membres, mêmes totaux.

**Acceptance Scenarios**:

1. **Given** des données réelles déjà chargées, **When** je relance le chargement, **Then** il est refusé sans rien
   dupliquer et m'invite à remettre la recette à zéro.
2. **Given** une recette remise à zéro, **When** je recharge les mêmes fichiers, **Then** j'obtiens les mêmes membres et
   les mêmes totaux.
3. **Given** des données réelles chargées, **When** une fusion sur `main` redéploie la recette, **Then** elles sont
   conservées et aucune donnée de démonstration ne s'y ajoute.

---

### User Story 5 - Compléter les opérations reprises (Priority: P2)

Le trésorier retrouve les justificatifs après l'import. Il saisit la vraie date des versements et joint les pièces aux
opérations reprises.

**Why this priority**: les totaux et les mois couverts sont justes sans elle ; les rapports par mois ne le deviennent
qu'une fois les dates saisies.

**Independent Test**: ouvrir un versement repris, saisir sa date et joindre un justificatif : la mention « Date à
confirmer » disparaît, le montant et les mois couverts n'ont pas changé.

**Acceptance Scenarios**:

1. **Given** des versements repris, **When** le trésorier ouvre la caisse, **Then** ceux sans date réelle portent la
   mention « Date à confirmer » et il peut n'afficher qu'eux.
2. **Given** un versement « Date à confirmer », **When** le trésorier saisit sa date, **Then** elle est enregistrée, la
   mention disparaît et le journal d'activité garde qui l'a saisie et quand.
3. **Given** une opération reprise sans justificatif (versement, adhésion, entrée ou sortie), **When** le trésorier en
   joint un, **Then** il est conservé avec l'opération et ne peut plus être retiré.
4. **Given** une date future ou située dans un mois clôturé, **When** le trésorier l'enregistre, **Then** elle est refusée
   avec la raison.
5. **Given** une date déjà confirmée, ou une opération saisie dans le backoffice, **When** on tente d'en changer la date,
   **Then** c'est refusé (SPEC 013).
6. **Given** un éditeur, **When** il tente l'une de ces saisies, **Then** il est refusé.
7. **Given** au moins un versement « Date à confirmer », **When** le trésorier veut clôturer un mois, **Then** c'est
   refusé avec le nombre de versements à compléter.

### Edge Cases

Anomalies réellement présentes dans les classeurs :

- **Téléphone absent** (deux membres) alors que le registre l'exige : membre chargé, téléphone affiché
  `[À CONFIRMER]`, relance WhatsApp désactivée.
- **Téléphones écrits de plusieurs façons** (espaces, parenthèses, indicatif étranger) : ramenés au format du registre
  sans changer les chiffres ; un numéro non reconnu est une anomalie bloquante.
- **Nom orthographié différemment** dans deux fichiers pour le même numéro : le fichier des adhésions fait foi, écart
  signalé.
- **Versement « 2025 » pour un membre adhérent en 2026**, ou supérieur aux mois écoulés depuis l'adhésion : voir FR-008.
- **Versements payés d'avance au-delà de l'exercice** : répartis sur les exercices suivants, dont le barème doit exister.
- **Membre sans aucun versement** : chargé sans paiement, ses mois restent dus.
- **Entrée « reste de cotisation » d'un membre** : risque de double compte avec ses versements ; anomalie bloquante
  jusqu'à la réponse du bureau.
- **Dons sans source** : un don décrit comme anonyme est marqué anonyme ; les autres gardent un donateur
  `[À CONFIRMER]`, jamais publié.
- **« Payé à » qui contient un moyen de paiement** : ce n'est pas un bénéficiaire ; bénéficiaire `[À CONFIRMER]`.
- **Catégories de dépense écrites de plusieurs façons** : rapprochées par une table de correspondance relue par le
  bureau ; une catégorie inconnue est bloquante.
- **Aucun justificatif** n'accompagne les dépenses : chargées sans
  justificatif, comptées dans le rapport, complétées ensuite à la main (US5).

Autres cas :

- Ligne « Total » : sert au contrôle, n'est jamais chargée.
- Numéro de membre en double, date illisible, montant nul, négatif ou non entier : bloquant.
- Échec en cours de chargement : la base reste dans son état précédent.
- Nouveau membre créé en recette après le chargement : il reçoit le numéro qui suit le plus grand numéro repris.

## Requirements *(mandatory)*

### Functional Requirements

**Chargement**

- **FR-001**: Le système MUST charger en recette les membres, les adhésions, les cotisations, les autres entrées et les
  sorties des quatre classeurs, en une seule opération lancée volontairement par le développeur.
- **FR-002**: Le chargement MUST être complet ou sans effet.
- **FR-003**: Le numéro d'origine de chaque membre MUST être conservé comme numéro de membre.
- **FR-004**: Le montant d'adhésion MUST être enregistré comme une recette distincte des cotisations, à la date
  d'adhésion, dans une catégorie « Adhésion ».
- **FR-005**: Les données chargées MUST respecter les règles du backoffice (SPEC 013, 014, 022), à ces exceptions près :
  le téléphone peut manquer, et une dépense reprise ne se modifie plus (elle se corrige par contre-passation).
- **FR-006**: Une donnée absente des classeurs MUST rester vide ou porter le repère `[À CONFIRMER]` ; elle MUST NOT être
  devinée.
- **FR-007**: Chaque paiement de cotisation MUST être lié à une recette de caisse, pour que le suivi et la caisse donnent
  le même total. Toutes les opérations reprises MUST être enregistrées sur un compte Masrvi unique.
- **FR-008**: Les versements MUST être répartis en mois de cotisation, au montant mensuel du classeur, à partir du mois
  d'adhésion et sans interruption.
- **FR-009**: Chaque membre MUST recevoir la catégorie « Membre actif », modifiable ensuite dans sa fiche.

**Contrôle**

- **FR-010**: Un contrôle à blanc MUST être possible avant tout chargement, sans modifier la base.
- **FR-011**: Le rapport MUST donner, par fichier, les lignes lues et chargées, le total recalculé, l'écart avec la ligne
  « Total » et les anomalies, désignées par fichier et numéro de ligne.
- **FR-012**: Une anomalie bloquante MUST empêcher tout le chargement.

**Protection**

- **FR-013**: Les classeurs et toute copie de leur contenu MUST NOT entrer dans le dépôt, les versions publiées, la chaîne
  d'intégration ou les journaux ; les tests utilisent des classeurs fictifs.
- **FR-014**: *Retirée le 2027-01-02* (HTTPS non requis pour la recette).
- **FR-015**: Les classeurs MUST être transmis au serveur par un canal chiffré et en être supprimés après le chargement.
- **FR-016**: L'accès aux données chargées MUST rester réservé aux rôles prévus par les SPEC 013 et 014, derrière les
  identifiants de la recette.
- **FR-017**: Le chargement MUST être refusé en production.

**Cohabitation avec la démonstration**

- **FR-018**: Une recette en données réelles MUST NOT contenir de membre, cotisation, compte, opération, subvention ou
  rapport de démonstration ; le contenu du site (accroche, actions, actualités, équipe, partenaires) reste celui de la
  démonstration.
- **FR-019**: Les données réelles MUST survivre aux redéploiements et un second chargement MUST NOT créer de doublon.
- **FR-020**: La remise à zéro de la SPEC 024 MUST effacer les données réelles ; les recharger est un geste distinct.
- **FR-021**: La SPEC 024 (FR-010, SC-003), les règles du projet et la procédure de recette MUST être mises à jour pour
  décrire cette exception.

**Complément après l'import**

- **FR-022**: Un versement repris MUST porter une date provisoire, signalée « Date à confirmer » partout où sa date
  s'affiche ; les rapports qui en contiennent MUST en indiquer le nombre et le montant.
- **FR-023**: Le trésorier et l'administrateur MUST pouvoir remplacer cette date une seule fois ; ni le montant, ni le
  compte, ni les mois couverts ne changent. D'ici là, le versement MUST NOT être rattaché à une subvention, dont les
  dépenses et recettes sont contrôlées par date.
- **FR-024**: Le trésorier et l'administrateur MUST pouvoir joindre un justificatif à toute opération reprise qui n'en a
  pas ; une fois joint, il suit les règles de la SPEC 013.
- **FR-025**: Un versement « Date à confirmer » MUST NOT recevoir de numéro de reçu ; il le reçoit quand sa date est
  confirmée (SPEC 022, FR-009).
- **FR-026**: La clôture d'un mois MUST être refusée tant qu'un versement reste « Date à confirmer ».

### Key Entities

- **Classeur source** : l'un des quatre fichiers du club ; une ligne par membre ou par mouvement, plus une ligne de total.
- **Membre repris** : numéro d'origine, nom, téléphone, date d'adhésion, catégorie.
- **Adhésion** : droit d'entrée payé une fois, distinct de la cotisation mensuelle.
- **Versement repris** : somme versée par un membre, répartie en mois couverts et liée à une recette.
- **Mouvement repris** : entrée ou sortie de caisse, avec catégorie, libellé et bénéficiaire éventuel.
- **Rapport de chargement** : comptes, totaux, écarts et anomalies, sans donnée personnelle.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % des membres du fichier des adhésions sont dans le registre, sans doublon.
- **SC-002**: L'écart entre les totaux de la recette et ceux des classeurs est de 0 MRU pour chaque fichier, hors
  corrections décidées par le bureau et listées dans le rapport.
- **SC-003**: 0 nom, téléphone ou montant réel dans le dépôt, les versions publiées et les journaux.
- **SC-004**: 0 donnée issue des classeurs visible sans les identifiants de recette et un compte du backoffice autorisé.
- **SC-005**: 100 % des anomalies présentes dans les classeurs fictifs de test sont signalées par le contrôle à blanc.
- **SC-006**: Le développeur recharge la recette depuis zéro en moins de 15 minutes.
- **SC-007**: Le solde de caisse affiché est comparé par le trésorier au solde réel et tout écart est expliqué.

## Assumptions

- « La recette » désigne l'environnement de la SPEC 024, et non les recettes de la caisse.
- Données chargées telles quelles, sans anonymisation : le bureau veut reconnaître ses membres. L'utilisateur a
  décidé que la validation du bureau n'est pas requise.
- La recette reste servie en HTTP : mots de passe, sessions et données des membres y circulent en clair. Risque accepté par
  l'utilisateur le 2027-01-02 ; ne jamais y réutiliser un mot de passe de production.
- Les classeurs sont une photographie : pas de synchronisation. Après le chargement, la saisie se fait dans le backoffice.
- Le montant mensuel est celui utilisé par les formules du classeur des versements, identique pour tous.
- Aucun écran nouveau. Des écrans existants changent : téléphone absent, mention « Date à confirmer », saisie de la date
  et du justificatif dans le détail d'une opération. Aucune planche ne les dessine : ils reprennent les composants
  existants et sont à valider par l'utilisateur, au mobile et au desktop.
- Les e-mails de la recette restent capturés. Une relance WhatsApp n'est jamais automatique, mais viserait un vrai membre :
  la procédure de recette le rappelle.
- Le chargement sur le serveur est une action soumise à la confirmation du développeur.

## Dependencies

- SPEC 013 (caisse), SPEC 014 et 022 (registre, cotisations, barème), SPEC 021 (numéro de membre), SPEC 024 (recette,
  remise à zéro), SPEC 025 (données de démonstration).

## Out of Scope

- Chargement en production : même besoin probable, mais dans une spec distincte une fois la recette validée.
- Actions, actualités, bureau et comptes utilisateurs réels, cités dans la carte Trello « Préparation des données de la
  recette » : absents des classeurs fournis.
- Accès HTTPS à la recette.
- Import de classeurs depuis le backoffice.
- Correction des classeurs eux-mêmes.
