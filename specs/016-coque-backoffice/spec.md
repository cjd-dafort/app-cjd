# Feature Specification: Coque du backoffice

**Feature Branch**: `016-coque-backoffice`

**Created**: 2026-10-09

**Status**: Draft

**Input**: User description: "docs/specs-input/016-coque-backoffice/spec-input.md (SPEC 016 — priorité P1, dépend des SPEC 001, 002 et 004). Maquette : https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4, planches BoSidebar, BoTabbar, BO · Mobile · Plus, BO · PC · Tableau de bord."

## Clarifications

### Session 2026-10-09

- Q: Où se trouve l'accès à « Mon mot de passe » ? → A: Sur la carte de la personne connectée (pied du menu latéral, haut de l'écran « Plus »), qui mène à l'écran de la SPEC 001.
- Q: Que devient l'écran « Plus » quand l'écran s'élargit au-delà de 1024 px ? → A: Il redirige vers le tableau de bord ; toutes ses entrées sont déjà dans le menu latéral.
- Q: Que montre la coque pour un écran qui n'existe pas encore (messages, finances, etc.) ? → A: Rien : l'entrée n'apparaît pas tant que son écran n'est pas livré ; aucun lien mort, aucun « bientôt ».

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Naviguer au téléphone (Priority: P1)

Un membre du bureau, connecté sur son téléphone, passe d'un écran à l'autre avec une barre d'onglets en bas de l'écran et un écran « Plus » qui regroupe le reste.

**Why this priority**: le backoffice est utilisé surtout au téléphone (constitution, principe II) ; sans navigation, chaque écran livré reste inaccessible autrement que par son adresse.

**Independent Test**: sur un écran de 390 px, passer de « Accueil » à « Paramètres du site » en deux touchers.

**Acceptance Scenarios**:

1. **Given** je suis connecté sur un écran de moins de 1024 px, **When** j'ouvre le backoffice, **Then** une barre d'onglets fixe en bas affiche : Accueil, Actions, Actualités, Messages, Plus ; l'onglet de la page courante est marqué visuellement et pour les lecteurs d'écran.
2. **Given** je touche « Plus », **Then** je vois ma carte (initiales, nom, rôle), puis les entrées regroupées (Contenu du site, Finances, Réglages), puis « Voir le site » et « Se déconnecter ».
3. **Given** un écran n'est pas encore livré, **Then** son entrée n'apparaît ni dans la barre d'onglets ni dans « Plus ».
4. **Given** il reste des paramètres à compléter, **Then** l'entrée « Paramètres du site » porte la pastille « N à compléter ».
5. **Given** je suis dans l'écran « Plus » ou sur une page, **Then** la barre d'onglets ne masque jamais le bas du contenu et respecte la zone sûre de l'écran.

---

### User Story 2 - Naviguer sur ordinateur (Priority: P1)

> **Évolution (SPEC 026, 2026-12-17)** : sur ordinateur, les groupes à plat de cette user story sont remplacés par des
> menus principaux en accordéon, avec un mode réduit aux icônes (72 px). Voir
> `specs/026-menu-lateral-repliable/spec.md`. Entrées, rôles, « Voir le site », carte et déconnexion restent ceux
> décrits ici.

Une personne du bureau, sur un ordinateur, garde un menu latéral visible en permanence et un en-tête de page avec ses actions.

**Why this priority**: les écrans d'édition (deux colonnes FR / AR) sont plus confortables sur grand écran ; le menu latéral y remplace la barre d'onglets.

**Independent Test**: à 1440 px, le menu latéral est visible et l'entrée de la page courante est marquée.

**Acceptance Scenarios**:

1. **Given** l'écran fait 1024 px ou plus, **Then** un menu latéral remplace la barre d'onglets : logo « C.J.D · Backoffice », groupes titrés (Contenu du site, Échanges, Finances, Réglages), entrée active marquée, pied avec ma carte (initiales, nom, rôle) et un bouton de déconnexion.
2. **Given** je redimensionne la fenêtre sous 1024 px, **Then** le menu latéral laisse la place à la barre d'onglets sans perdre la page courante ni ma saisie en cours.
3. **Given** j'ouvre une page, **Then** son en-tête (titre de page, actions éventuelles) s'affiche au-dessus du contenu, à droite du menu.
4. **Given** j'ouvre l'adresse de l'écran « Plus » sur grand écran, **Then** je suis ramené au tableau de bord.

---

### User Story 3 - Ne voir que ce que mon rôle permet (Priority: P1)

Chaque personne voit uniquement les entrées auxquelles son rôle donne accès.

**Why this priority**: évite les impasses (clic puis « accès refusé ») et limite l'exposition des écrans d'administration.

**Independent Test**: un Éditeur ne voit pas « Paramètres du site » ; un Administrateur le voit.

**Acceptance Scenarios**:

1. **Given** je suis Éditeur, **Then** je ne vois ni « Paramètres du site » ni « Utilisateurs ».
2. **Given** je suis Administrateur, **Then** je vois toutes les entrées des écrans livrés.
3. **Given** je suis Trésorier (SPEC 013), **Then** la barre d'onglets affiche : Accueil, Caisse, Cotisations, Rapports, Plus.
4. **Given** une entrée est masquée, **When** j'ouvre quand même son adresse, **Then** l'application me refuse comme avant : la visibilité d'une entrée ne remplace jamais le contrôle d'accès de l'API.

---

### User Story 4 - Gérer mon compte depuis la coque (Priority: P2)

Depuis ma carte, j'accède à mon mot de passe, au site public et à la déconnexion.

**Why this priority**: ces actions existaient dans une barre provisoire ; la coque les reprend à leur place définitive.

**Independent Test**: toucher la carte, arriver sur « Mon mot de passe » ; toucher « Se déconnecter », arriver sur la connexion.

**Acceptance Scenarios**:

1. **Given** je touche ma carte, **Then** j'accède à l'écran « Mon mot de passe » (SPEC 001).
2. **Given** je touche « Voir le site », **Then** le site public s'ouvre.
3. **Given** je touche « Se déconnecter », **Then** ma session se ferme et la page de connexion s'affiche.

---

### User Story 5 - Clavier et lecteur d'écran (Priority: P2)

Une personne qui navigue au clavier ou avec un lecteur d'écran atteint le contenu sans parcourir tout le menu.

**Why this priority**: accessibilité WCAG 2.2 AA (constitution, principe IV).

**Independent Test**: depuis le début de page, la première étape de tabulation est « Aller au contenu ».

**Acceptance Scenarios**:

1. **Given** j'appuie sur Tab depuis le début de la page, **Then** le premier élément est « Aller au contenu » ; l'activer place le focus sur le contenu principal.
2. **Given** le menu et la barre d'onglets, **Then** chacun est une région de navigation nommée, chaque entrée a une zone tactile d'au moins 44 px et un focus visible.

---

### Edge Cases

- **Aucune entrée accessible** : un rôle sans écran livré voit au moins le tableau de bord ; l'écran « Plus » reste réduit à la carte, « Voir le site » et « Se déconnecter ».
- **Nom très long** : le nom et le rôle de la carte sont tronqués sans casser la mise en page.
- **Écran de connexion et lien de connexion** : ils s'affichent sans la coque (personne n'est encore connecté).
- **Session expirée** : le retour à la connexion se fait comme avant (SPEC 001), sans coque.
- **Compteur « à compléter » indisponible** : l'entrée « Paramètres du site » s'affiche sans pastille plutôt que de bloquer la coque.
- **Écrans étroits (< 360 px)** : les libellés d'onglets restent lisibles (retour à la ligne ou taille réduite), sans défilement horizontal.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le backoffice DOIT afficher la coque (menu latéral ou barre d'onglets) autour de toute page, sauf la connexion et l'ouverture d'un lien de connexion.
- **FR-002**: La bascule entre menu latéral et barre d'onglets DOIT se faire à 1024 px de largeur, sans rechargement ni perte de la page courante.
- **FR-003**: La navigation (entrées, groupes, icônes, rôles autorisés, onglets mobiles) DOIT provenir d'une seule définition partagée par le menu latéral, la barre d'onglets et l'écran « Plus ».
- **FR-004**: Une entrée DOIT n'apparaître que si son écran existe et que le rôle de la personne y donne accès.
- **FR-005**: La page courante DOIT être marquée visuellement et pour les lecteurs d'écran.
- **FR-006**: La pastille « N à compléter » de « Paramètres du site » DOIT refléter le compteur de la SPEC 002 pour un administrateur, et ne pas bloquer l'affichage si le compteur est indisponible.
- **FR-007**: La coque DOIT porter l'accès à « Mon mot de passe », à « Voir le site » et à « Se déconnecter ».
- **FR-008**: La barre d'onglets DOIT respecter la zone sûre en bas de l'écran et ne jamais masquer le dernier contenu de la page.
- **FR-009**: Sur grand écran, l'adresse de l'écran « Plus » DOIT rediriger vers le tableau de bord.
- **FR-010**: Un lien « Aller au contenu » DOIT être le premier élément atteignable au clavier et placer le focus sur le contenu principal.
- **FR-011**: Les éléments de la coque (icône, pastille, avatar, menu latéral, barre d'onglets, en-tête de page) DOIVENT être réutilisables par les écrans suivants.
- **FR-012**: Chaque entrée de navigation DOIT avoir une zone tactile d'au moins 44 px et un focus visible ; la coque DOIT respecter `prefers-reduced-motion`.

### Key Entities *(include if feature involves data)*

- **Entrée de navigation** : libellé, icône, destination, groupe, rôles autorisés, écran livré ou non, place éventuelle dans la barre d'onglets (jeu « bureau » ou « trésorier »).
- **Groupe de navigation** : titre (Contenu du site, Échanges, Finances, Réglages) et liste ordonnée d'entrées.
- **Carte de la personne connectée** : initiales, nom, rôle (données de la session, SPEC 001).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Depuis n'importe quel écran livré, un autre écran livré est atteint en au plus deux touchers sur mobile et un clic sur ordinateur.
- **SC-002**: Aucune violation WCAG 2.2 AA détectée par l'outil automatique sur la coque à 390 px et à 1440 px.
- **SC-003**: Ajouter un écran à la navigation par une spec ultérieure ne demande de modifier qu'une seule définition.
- **SC-004**: Aucune entrée visible ne mène à un écran inexistant ou refusé pour le rôle de la personne (0 lien mort sur l'ensemble des tests).
- **SC-005**: La page courante reste la même, avec sa saisie en cours, quand on traverse la limite de 1024 px dans les deux sens.

## Assumptions

- Les écrans de la maquette non encore livrés (actions, actualités, messages, constat, bureau, finances) ne figurent pas dans la coque tant que leur spec n'est pas implémentée ; chaque spec ajoute sa propre entrée.
- Le rôle « Trésorier » n'existe qu'avec la SPEC 013 ; la coque prévoit son jeu d'onglets mais ne l'active qu'à ce moment.
- La recherche de l'en-tête PC de la maquette et les notifications sont hors périmètre (SPEC 011).
- Le backoffice reste en français seul (spec technique §9.2) ; le sens de lecture est de gauche à droite sauf les champs arabes d'édition.
- Les écarts à la maquette sont assumés : zone tactile du menu latéral à 44 px (maquette : 38 px), accès au mot de passe porté par la carte de la personne.
