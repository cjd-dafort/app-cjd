### SPEC 016 — Coque du backoffice (mise en page, menu latéral, barre d'onglets, écran « Plus »)

**Branche** `016-coque-backoffice` · **Priorité** P1 (socle de toutes les specs d'écran) · **Dépend de** 001, 002, 004 · **Précède** 005 à 011, 013 à 015

**Maquette (source de vérité)** : https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4 — planches *BoSidebar*, *BoTabbar*, *BO · Mobile · Plus*, *BO · PC · Tableau de bord* (en-tête de page), *BO · Mobile · Accueil*. Lire l'artifact distant avant d'écrire la spec ; `docs/design/` n'est qu'un secours.

#### User Scenarios & Testing

**US1 — Naviguer au téléphone (P1)**
*Test indépendant* : sur un écran de 390 px, une personne connectée passe de « Accueil » à « Plus » puis à « Paramètres du site » en deux touchers, sans jamais saisir d'adresse.

1. **Étant donné** que je suis connecté, **quand** j'ouvre le backoffice sur un écran de moins de 1024 px, **alors** une barre d'onglets fixe en bas affiche : Accueil, Actions, Actualités, Messages, Plus. L'onglet de la page courante est marqué (indicateur or et `aria-current="page"`).
2. **Quand** je touche « Plus », **alors** je vois ma carte (initiales, nom, rôle) puis les entrées regroupées : *Contenu du site*, *Finances*, *Réglages*, puis « Voir le site » et « Se déconnecter ».
3. **Étant donné** qu'un écran n'est pas encore livré, **alors** son entrée n'apparaît ni dans la barre d'onglets ni dans « Plus » (jamais de lien mort).
4. **Étant donné** qu'il reste des paramètres à compléter, **alors** l'entrée « Paramètres du site » porte la pastille « N à compléter ».

**US2 — Naviguer sur ordinateur (P1)**
*Test indépendant* : à 1440 px, le menu latéral est visible en permanence et l'entrée de la page courante est marquée.

1. **Quand** l'écran fait 1024 px ou plus, **alors** un menu latéral de 264 px remplace la barre d'onglets : logo « C.J.D · Backoffice », groupes titrés (Contenu du site, Échanges, Finances, Réglages), entrée active marquée, pied avec ma carte (initiales, nom, rôle) et un bouton de déconnexion.
2. **Quand** je redimensionne la fenêtre sous 1024 px, **alors** le menu latéral laisse la place à la barre d'onglets sans perdre la page courante ni ma saisie en cours.
3. **Quand** j'ouvre une page, **alors** son en-tête (titre de page et actions) s'affiche au-dessus du contenu, dans la zone à droite du menu.

**US3 — Ne voir que ce que mon rôle permet (P1)**
1. **Étant donné** que je suis Éditeur, **alors** je ne vois ni « Paramètres du site » ni « Utilisateurs ».
2. **Étant donné** que je suis Administrateur, **alors** je vois toutes les entrées des écrans livrés.
3. **Étant donné** que je suis Trésorier (SPEC 013), **alors** la barre d'onglets affiche : Accueil, Caisse, Cotisations, Rapports, Plus.
4. La visibilité d'une entrée ne remplace jamais le contrôle d'accès de l'API.

**US4 — Gérer mon compte (P2)**
1. **Quand** je touche ma carte (menu latéral ou « Plus »), **alors** j'accède à « Mon mot de passe » (SPEC 001).
2. **Quand** je touche « Se déconnecter », **alors** ma session se ferme et la page de connexion s'affiche.

**US5 — Clavier et lecteur d'écran (P2)**
1. **Quand** j'appuie sur Tab depuis le début de page, **alors** le premier élément est « Aller au contenu » ; il place le focus sur le contenu principal.
2. Le menu et la barre d'onglets sont des régions de navigation nommées ; chaque entrée a une zone tactile d'au moins 44 px et un focus visible.

#### Requirements
- **FR-001** : Le backoffice DOIT afficher la coque (menu latéral ou barre d'onglets) autour de toute page, sauf la connexion, l'ouverture d'un lien de connexion et les écrans plein cadre de saisie qui l'indiquent.
- **FR-002** : La bascule menu latéral / barre d'onglets DOIT se faire à 1024 px, sans rechargement.
- **FR-003** : La navigation DOIT provenir d'une seule définition (entrées, groupes, icônes, rôles autorisés), partagée par le menu latéral, la barre d'onglets et l'écran « Plus ».
- **FR-004** : Une entrée DOIT n'apparaître que si son écran existe et que le rôle de la personne y donne accès.
- **FR-005** : La page courante DOIT être marquée visuellement et pour les lecteurs d'écran.
- **FR-006** : La pastille « N à compléter » de « Paramètres du site » DOIT refléter le compteur de la SPEC 002.
- **FR-007** : La coque DOIT porter l'accès à « Mon mot de passe », à « Voir le site » (lien vers le site public) et à « Se déconnecter ».
- **FR-008** : La barre d'onglets DOIT respecter la zone sûre en bas de l'écran et ne jamais masquer le dernier contenu.
- **FR-009** : Les composants de la coque (icône, pastille, avatar, menu, barre d'onglets, en-tête de page) DOIVENT être réutilisables par les specs suivantes.

#### Success Criteria
- **SC-001** : Depuis n'importe quel écran livré, un autre écran livré est atteint en au plus deux touchers sur mobile et un clic sur ordinateur.
- **SC-002** : Aucune violation WCAG 2.2 AA détectée par l'outil automatique sur la coque à 390 px et à 1440 px.
- **SC-003** : Ajouter un écran à la navigation par une spec ultérieure ne demande de modifier qu'une seule définition.

#### Hors périmètre
Recherche de l'en-tête PC, tableau de bord réel (SPEC 011), écrans métier, notifications.

#### Questions ouvertes (à trancher en `/speckit-clarify`)
- Où placer « Mon mot de passe » : sur la carte utilisateur (proposition) ou dans un menu dédié ?
- Au-delà de 1024 px, que devient l'adresse de l'écran « Plus » : redirection vers le tableau de bord (proposition) ?
