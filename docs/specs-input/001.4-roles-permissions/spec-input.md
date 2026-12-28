### SPEC 001.4 — Vue « Rôles et permissions »

**Spec parente** SPEC 001 (FR-005) · **Branche** `031-vues-connexion-reglages` · **Priorité** P2 · **Dépend de** 001.3 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Utilisateurs` (onglet « Rôles et permissions ») | BO-PC-Utilisateurs-Roles |

#### Contenu de la vue

**Ordinateur** : mention « Rôles fixes en V1 » ; onglets « Toutes », « Éditeur », « Trésorier » ; recherche ; colonnes « Permission », « Administrateur », « Éditeur », « Trésorier ». Aucune fiche.

**Téléphone** : « Rôles fixes en V1 : on choisit le rôle d'une personne, pas ses permissions une à une. » ; colonnes « Admin », « Éditeur », « Trésorier ».

Chaque case est lue « Autorisé » ou « Non autorisé ».

| Permission | Administrateur | Éditeur | Trésorier |
|---|---|---|---|
| « Contenu du site (accroche, constat, actions, actualités, bureau) » | oui | oui | non |
| « Supprimer un contenu » | oui | non | non |
| « Messages du formulaire » | oui | oui | non |
| « Caisse : saisir recettes et dépenses » | oui | non | oui |
| « Caisse : valider une dépense » | oui | non | non |
| « Cotisations et cartes de membre » | oui | non | oui |
| « Révoquer une carte de membre » | oui | non | non |
| « Rapports et exports financiers » | oui | non | oui |
| « Paramètres du site » | oui | non | non |
| « Utilisateurs et rôles » | oui | non | non |
| « Journal d'activité complet » | oui | non | non |

#### User Scenarios & Testing

*Test indépendant* : pour chaque case « Non autorisé », l'API répond 403 au rôle concerné.

1. **Quand** j'ouvre la vue, **alors** je vois qui peut faire quoi, sans pouvoir le modifier.
2. **Quand** je clique sur l'onglet « Trésorier », **alors** seules ses permissions restent.

#### Requirements

- **FR-001** : La matrice DOIT venir de la même source que le contrôle d'accès de l'API.
- **FR-002** : Un menu interdit à un rôle NE DOIT PAS apparaître dans sa navigation.
