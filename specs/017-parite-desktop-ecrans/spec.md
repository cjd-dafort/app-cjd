# Feature Specification: Parité desktop des écrans livrés

**Feature Branch**: `017-parite-desktop-ecrans`

**Created**: 2026-10-10

**Status**: Draft

**Input**: User description: "docs/specs-input/017-parite-desktop-ecrans/spec-input.md (SPEC 017 — priorité P1, dépend des SPEC 001, 002, 003 et 016). Origine : spec fonctionnelle v1.2, principe II « mobile et desktop à égalité ». Le balayage de la spec 019 montre qu'aucun écran ne déborde de 360 à 1920 px : l'écart est de mise en page desktop."

## Maquettes de référence

Source de vérité : l'artifact des maquettes (lu le 2026-10-10). Chaque écran a une planche mobile (390 px) et une planche desktop (1440 px), acceptées ensemble.

| Écran livré | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Connexion (lien ou mot de passe, état « lien envoyé ») | `BO-Mobile-Connexion` | `BO-PC-Connexion` |
| Paramètres du site et Utilisateurs | `BO-Mobile-Parametres` | `BO-PC-Parametres` (section `#utilisateurs`) |
| Plus | `BO-Mobile-Plus` | sans objet : redirige vers le tableau de bord (spec 016) |
| Lien magique et invitation (page hors coque) | à rapprocher de `BO-Mobile-Connexion` | **aucune planche** : reprend la mise en page de `BO-PC-Connexion` (voir Assumptions) |
| Mon mot de passe (page protégée, dans la coque) | — | **aucune planche** : carte centrée dans la coque, comme les autres pages protégées (voir Assumptions) |
| Sélecteur de média et recadrage | — | **aucune planche** (voir Assumptions) |
| Actions (détail), Message (détail) | `BO-Mobile-Action`, `BO-Mobile-Message` | **aucune planche** `BO-PC-Action` / `BO-PC-Message` (à fournir avant les specs 006 et 009) |

Éléments des planches desktop à reproduire :
- **Connexion** : deux colonnes, un panneau bleu nuit de 560 px à gauche (logo, accroche « Le site du club, entre les mains du bureau. », texte d'appui, mention « Accès réservé aux membres du bureau du C.J.D. ») et le formulaire de 440 px centré à droite. Le mot de passe oublié se place sur la ligne de l'étiquette du champ.
- **Paramètres** : en-tête de page avec titre, pastille « N champs à compléter » et bouton « Enregistrer » à droite ; contenu en deux colonnes de cartes (Dons par mobile, Contact, Association, Réseaux et notifications) ; section Utilisateurs pleine largeur en tableau (Personne, Rôle, Connexion, Dernière activité, Gérer) avec rappel des trois rôles en pied.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Se connecter sur ordinateur (Priority: P1)

Un membre du bureau ouvre le backoffice sur ordinateur et se connecte (lien par e-mail ou mot de passe) avec la mise en page desktop de la maquette, de la demande du lien jusqu'à l'arrivée sur le tableau de bord.

**Why this priority**: la connexion est la porte d'entrée de tout le backoffice ; une demande de lien sur ordinateur suivie d'une ouverture au téléphone est un cas courant (spec 001).

**Independent Test**: à 1440 px, parcourir connexion par lien, état « Vérifiez votre boîte e-mail », ouverture du lien, connexion par mot de passe, mot de passe oublié ; comparer à `BO-PC-Connexion`. Puis, une fois connecté, ouvrir « Mon mot de passe » et le comparer aux autres pages protégées.

**Acceptance Scenarios**:

1. **Given** un écran de 1024 px ou plus, **When** j'ouvre la connexion, **Then** je vois le panneau d'accroche à gauche et le formulaire à droite comme sur la maquette desktop ; en dessous de 1024 px, la mise en page mobile s'affiche.
2. **Given** l'écran de connexion desktop, **When** je demande un lien puis que je bascule en mot de passe, **Then** les trois états (lien, lien envoyé, mot de passe) s'affichent comme sur la maquette, avec le même texte que sur mobile.
3. **Given** les pages d'ouverture du lien magique et d'invitation (hors coque), **When** je les ouvre à 1440 px, **Then** elles reprennent la mise en page de la connexion desktop, sans écran « étiré » du mobile ; **Given** l'écran « Mon mot de passe » (dans la coque), **When** je l'ouvre à 1440 px, **Then** son formulaire est dans une carte centrée à côté du menu latéral, avec le même contenu qu'au téléphone.
4. **Given** l'usage du clavier seul, **When** je parcours ces écrans, **Then** l'ordre de tabulation suit l'ordre visuel et le focus reste visible.

---

### User Story 2 - Gérer les paramètres et les utilisateurs sur ordinateur (Priority: P1)

Un administrateur modifie les paramètres du site et gère les comptes sur ordinateur avec la mise en page desktop de la maquette : cartes en deux colonnes, bouton « Enregistrer » dans l'en-tête, utilisateurs en tableau.

**Why this priority**: le renseignement des numéros de don et la gestion des comptes sont des fonctions P1 des specs 001 et 002, et doivent être aussi simples sur ordinateur qu'au téléphone.

**Independent Test**: à 1440 px, renseigner les numéros de don, enregistrer, inviter un membre depuis le tableau ; comparer à `BO-PC-Parametres`.

**Acceptance Scenarios**:

1. **Given** un écran de 1024 px ou plus, **When** j'ouvre les paramètres, **Then** les quatre cartes sont visibles en deux colonnes sans section repliée, avec le titre, la pastille de champs à compléter et « Enregistrer » dans l'en-tête de page.
2. **Given** un écran de moins de 1024 px, **When** j'ouvre les paramètres, **Then** le comportement mobile (sections repliables, bouton « Enregistrer » collant en bas) est inchangé.
3. **Given** la section Utilisateurs à 1440 px, **When** je la consulte, **Then** les comptes sont en tableau (personne et e-mail, rôle, mode de connexion, dernière activité, action « Gérer ») avec le rappel des trois rôles ; **When** je clique « + Inviter un membre », **Then** le formulaire d'invitation fonctionne comme sur mobile.
4. **Given** une saisie en cours, **When** je redimensionne la fenêtre de part et d'autre de 1024 px, **Then** je ne perds ni la page ni ma saisie.

---

### User Story 3 - Ajouter et recadrer une photo à la souris et au clavier (Priority: P1)

Un membre du bureau ajoute une photo depuis son ordinateur en la glissant dans la zone du sélecteur, puis la recadre à la souris ou au clavier, sans dépendre du geste tactile.

**Why this priority**: la v1.2 exige glisser-déposer, souris et clavier sur desktop. Le glisser-déposer du sélecteur n'existe pas encore ; le recadrage est déjà utilisable à la souris et au clavier (vérifié dans le code le 2026-10-10) et doit seulement être prouvé par des tests, avec les touches de zoom ajoutées (WCAG 2.5.7).

**Independent Test**: sur ordinateur, glisser une image dans le sélecteur d'une action, la recadrer avec la souris, puis refaire l'opération au clavier seul.

**Acceptance Scenarios**:

1. **Given** le sélecteur de média sur ordinateur, **When** je glisse une image dans la zone, **Then** elle est envoyée comme si je l'avais choisie, avec les mêmes contrôles (type, poids) et les mêmes messages d'erreur.
2. **Given** un fichier non pris en charge glissé dans la zone, **When** je le dépose, **Then** je reçois le même refus clair que par le bouton « Choisir une photo », sans rien envoyer.
3. **Given** le recadrage ouvert, **When** j'utilise la souris (déplacement de l'image, curseur de zoom), **Then** le cadrage change comme au doigt.
4. **Given** le recadrage ouvert, **When** j'utilise le clavier seul (flèches pour déplacer, touches plus et moins pour zoomer, une touche pour valider et une pour annuler), **Then** je peux cadrer et valider sans souris, et chaque commande est annoncée par un libellé accessible.
5. **Given** un téléphone, **When** j'ajoute et recadre une photo, **Then** le comportement tactile actuel est inchangé.

---

### User Story 4 - Garder la parité visible dans les maquettes (Priority: P2)

La personne qui conçoit les écrans suivants (actions, messages) dispose, pour chaque écran de détail, d'une planche mobile et d'une planche desktop.

**Why this priority**: les planches `BO-PC-Action` et `BO-PC-Message` manquent ; sans elles, les specs 006 et 009 ne pourront pas respecter la règle « deux maquettes par écran ». Les planches sont un travail de conception, pas de code.

**Independent Test**: la table de traçabilité de la spec fonctionnelle et `docs/design/README.md` listent `BO-PC-Action` (spec 006) et `BO-PC-Message` (spec 009) comme planches à concevoir, et une demande de conception détaillée est remise à la personne qui tient l'artifact. L'artifact lui-même n'est pas modifié par cette spec.

**Acceptance Scenarios**:

1. **Given** la traçabilité et la demande de conception, **When** je les consulte, **Then** chaque planche mobile d'écran de détail sans planche desktop y figure avec l'écran et la spec qui l'attendent ; l'ajout effectif des planches dans l'artifact relève de la personne qui conçoit et conditionne la livraison des specs 006 et 009.
2. **Given** la spec fonctionnelle, **When** je consulte la traçabilité maquettes → specs, **Then** `BO-PC-Action` figure en spec 006 et `BO-PC-Message` en spec 009.

---

### Edge Cases

- Fenêtre redimensionnée de 1023 à 1024 px avec un formulaire à moitié rempli : aucune saisie perdue (déjà exigé par la spec 016 pour la coque, étendu à ces écrans).
- Droite à gauche : le backoffice est en français seul (spec technique §9.2) ; seuls les champs arabes des cartes (Siège, Nom) gardent `dir="rtl"` et `lang="ar"` comme sur la maquette, et la mise en page utilise uniquement des propriétés logiques, de sorte qu'elle se retournerait sans modification si l'interface devenait bilingue.
- 360 px et 1920 px : aucun défilement horizontal (NFR-07, déjà contrôlé par la spec 019) ; à 1920 px, le contenu garde une largeur lisible et ne s'étire pas.
- Glisser un fichier sur la page en dehors de la zone : tant qu'un sélecteur de média est affiché, le navigateur n'ouvre pas le fichier à la place de l'application ; sur les écrans sans sélecteur, le comportement du navigateur est inchangé.
- Plusieurs fichiers glissés d'un coup : un seul est retenu, avec un message qui le dit.
- Recadrage au clavier avec un lecteur d'écran : la position et le niveau de zoom sont annoncés après chaque commande.
- Données de démonstration des planches (noms, e-mails, numéros de téléphone) : jamais reprises comme contenu ; repères `[À CONFIRMER]` pour toute donnée absente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Les écrans de connexion, d'ouverture de lien magique et d'invitation DOIVENT avoir une mise en page desktop conforme à `BO-PC-Connexion` à partir de 1024 px, et la mise en page mobile en dessous ; l'écran « Mon mot de passe », situé dans la coque, DOIT présenter son formulaire dans une carte centrée à partir de 1024 px.
- **FR-002**: L'écran Paramètres du site DOIT avoir une mise en page desktop conforme à `BO-PC-Parametres` à partir de 1024 px (cartes en deux colonnes, sans sections repliées, titre, pastille et « Enregistrer » dans l'en-tête de page), et conserver le comportement mobile en dessous.
- **FR-003**: La liste des utilisateurs DOIT s'afficher en tableau à partir de 1024 px (personne et e-mail, rôle, connexion, dernière activité, action) avec le rappel des trois rôles, et en cartes ou liste compacte en dessous.
- **FR-004**: Le sélecteur de média DOIT accepter le glisser-déposer d'un fichier sur sa zone, avec les mêmes contrôles et messages que le choix par bouton.
- **FR-005**: Le recadrage DOIT rester utilisable à la souris et au clavier seul (déplacement, zoom par curseur et par touches plus et moins, validation, annulation), avec des commandes nommées et la position annoncée aux technologies d'assistance, en plus du geste tactile existant. Ces capacités existent déjà, hors les touches de zoom ; elles sont à démontrer par test.
- **FR-006**: Les pastilles, libellés et textes de ces écrans DOIVENT être identiques en mobile et en desktop ; aucune fonction n'existe dans un seul format.
- **FR-007**: Chaque écran concerné DOIT passer le contrôle d'accessibilité automatique à 390 px et à 1440 px ; les champs arabes des cartes sont contrôlés avec leur direction.
- **FR-008**: Les planches `BO-PC-Action` et `BO-PC-Message` DOIVENT être ajoutées à l'artifact des maquettes et à la traçabilité de la spec fonctionnelle (travail de conception, pas de code).
- **FR-009**: Le contrôle de non-régression de la spec 019 (parcours dans les deux formats, six largeurs) DOIT rester vert après cette spec.

### Key Entities

- **Écran à parité**: un écran livré avec sa planche mobile, sa planche desktop, sa bascule à 1024 px et ses contrôles automatiques dans les deux formats.
- **Planche**: une maquette d'écran, mobile (390 px) ou desktop (1440 px), dans l'artifact des maquettes.
- **Commande de recadrage**: une action de cadrage (déplacer, zoomer, valider, annuler) accessible à la souris, au clavier et au doigt.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un administrateur renseigne les deux numéros de don en moins de 2 minutes sur ordinateur comme au téléphone (mise à jour de la spec 002).
- **SC-002**: Un membre du bureau ajoute et décrit une photo en moins de 2 minutes sur ordinateur comme au téléphone, par glisser-déposer ou par choix de fichier (même seuil que la spec 003, mis à jour pour couvrir l'ordinateur).
- **SC-003**: 100 % des écrans livrés ont leurs deux planches et passent leurs parcours dans les deux formats.
- **SC-004**: 0 violation d'accessibilité automatique sur ces écrans à 390 px et à 1440 px ; le recadrage est faisable sans souris ni écran tactile.
- **SC-005**: 0 information présente dans un format et absente dans l'autre sur ces écrans.

## Assumptions

- Les écrans sans planche desktop propre reprennent : pour le lien magique et l'invitation (hors coque), la mise en page de `BO-PC-Connexion` ; pour « Mon mot de passe » (dans la coque), une carte centrée comme les autres pages protégées. C'est un écart à la règle « deux maquettes par écran » : il est consigné dans le plan (Complexity Tracking) et doit être validé par la personne qui tient les maquettes avant la fusion ; si elle préfère une autre planche, elle la publie avant l'implémentation.
- Exceptions assumées à l'égalité des textes (SC-005) : l'aide « Glissez une image ici ou choisissez un fichier. » n'existe qu'à partir de 1024 px (le glisser-déposer est un geste de souris, le bouton reste la voie commune) ; le texte du panneau d'accroche de la connexion desktop est propre à la planche desktop (l'en-tête mobile affiche son propre texte).
- Le sélecteur de média et son recadrage n'ont pas de planche desktop : ils s'insèrent dans les écrans qui les utilisent et leur composition est fixée par les planches de ces écrans ; seule l'interaction (glisser-déposer, souris, clavier) est ajoutée.
- L'écran « Plus » reste réservé au mobile (redirection vers le tableau de bord à partir de 1024 px, spec 016) : aucune planche desktop n'est attendue.
- Les données de démonstration des planches (noms, e-mails, téléphones) ne sont pas du contenu ; les valeurs affichées viennent de l'API ou sont des repères `[À CONFIRMER]`.
- Les planches `BO-PC-Action` et `BO-PC-Message` sont conçues par la personne en charge des maquettes ; cette spec en demande la livraison et la traçabilité, pas le dessin. Les écrans correspondants sont livrés par les specs 006 et 009.
- Cette spec dépend de la spec 019 : ses contrôles de largeur et de format servent de filet de sécurité ; elle ne modifie aucune règle métier ni donnée.
- La bascule mobile/desktop reste à 1024 px, comme la coque (spec 016) ; le comportement de la coque n'est pas modifié.
