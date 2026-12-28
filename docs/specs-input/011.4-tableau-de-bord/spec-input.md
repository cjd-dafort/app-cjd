### SPEC 011.4 — Vue « Tableau de bord »

**Spec parente** SPEC 011 (US1 à US3) · **Branche** `030-vues-menu-tableau-de-bord` · **Priorité** P1 · **Dépend de** 011 · **Accès** tous les rôles, contenu filtré

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Accueil | BO-PC-Accueil |

#### Contenu de la vue

**Ordinateur**

- En-tête : titre, date du jour, recherche « Rechercher une action, un membre… » (six résultats au plus, chacun avec son type, puis « {n} autres : précisez la recherche » ; ou « Aucune action ni aucun membre trouvé. »), boutons « Nouvelle action » (ouvre la vue 006.1), « Dépense » et « Encaisser une cotisation ».
- Quatre repères : « Disponible » (« Octobre : + 62 500 / − 28 900 »), « Cotisations à ce jour » (encaissé sur attendu, pourcentage), « Membres actifs » (« dont 32 à jour »), « Actions sur le site » (« et 1 brouillon »).
- « À faire, du plus urgent au moins urgent » :

| Tâche | Détail | Bouton |
|---|---|---|
| « Valider 2 dépenses » | « Caisse, 20 500 MRU saisis par Dialla Camara » | « Valider » |
| « Clôturer septembre » | « 41 opérations, écart de caisse 0 MRU » | « Contrôler » |
| « Répondre à 4 messages » | « Dont 2 non lus, d'une ONG et d'un futur bénévole » | « Lire » |
| « Publier 2 brouillons » | « Cours de vacances 6AF et 4AS · Actualité de rentrée » | « Relire » |
| « Relancer 9 cotisations » | « 4 000 MRU en retard ou partiels » | « Relancer » |
| « Générer 10 cartes de membre » | « Pour les membres à jour ou exemptés » | « Générer » |
| « Ajouter les numéros Bankily et Masrvi » | « Le bloc « Faire un don » affiche encore des repères » | « Compléter » |
| « Confirmer un chiffre du constat » | « Admis au BEPC 2026 : [57] sur 73 » | « Confirmer » |
| « Traduire une action en arabe » | titre de l'action | « Traduire » |

- « Où est l'argent » : solde des quatre comptes.
- « Activité de l'équipe » : quatre dernières activités et lien « Tout le journal ».

**Téléphone** : « Backoffice C.J.D », « Site en ligne », « Voir le site », profil ; « Bonjour, [Prénom] », « 5 choses demandent votre attention. » ; « À faire » (messages, traduction, brouillons, dépenses, numéros de don) ; « Nouvelle action », « Actualité » ; « Dernières modifications ».

#### User Scenarios & Testing

*Test indépendant* : valider les deux dépenses en attente ; la tâche disparaît et les autres remontent.

1. **Quand** je clique sur le bouton d'une tâche, **alors** la vue concernée s'ouvre.
2. **Étant donné** un éditeur, **alors** il ne voit ni finances ni paramètres. La recherche suit la saisie, sans tenir compte des accents ; « Échap » la vide.

#### Différences

- L'ordre et la liste « À faire » ne sont pas les mêmes. Retenu : ceux de l'ordinateur, à reprendre au téléphone.

#### Non dessiné

- Rien à faire ; tableau de bord d'un éditeur et d'un trésorier.

#### Requirements

- **FR-001** : Les nombres DOIVENT être les mêmes que dans les vues ouvertes.
- **FR-002** : L'ordre des tâches DOIT être celui du tableau ci-dessus.
- **FR-003** : La vue DOIT se charger avec une seule requête, en moins de 1 s.
