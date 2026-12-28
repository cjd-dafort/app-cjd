### SPEC 011.5 — Vue « Menu et navigation »

**Spec parente** SPEC 011 (US4) · **Branche** `030-vues-menu-tableau-de-bord` · **Priorité** P1 · **Dépend de** 001 · **Accès** tous les rôles, menus filtrés

| Téléphone | Ordinateur |
|---|---|
| `BoTabbar`, `BO-Mobile-Plus` | `BoSidebar`, `BoSidebar-Reduit`, `BO-PC-Caisse-Reduit` |

#### Contenu de la vue

**Ordinateur** : logo et bouton « Réduire le menu » ou « Déplier le menu » ; « Tableau de bord », puis quatre menus avec icône :

| Menu | Pages, dans l'ordre |
|---|---|
| « Contenu du site » | « Page d'accueil », « Constat et résultats », « Actions », « Actualités », « Bureau », « Partenaires » |
| « Échanges » | « Messages » |
| « Finances » | « Membres », « Caisse », « Cotisations », « Cartes de membre », « Rapports » |
| « Réglages » | « Paramètres du site », « Utilisateurs », « Journal d'activité », « Mon compte » |

En bas : « Voir le site » ; initiales, nom et rôle (ouvre « Mon compte ») ; « Se déconnecter ». Pastilles sur « Échanges » (messages) et « Finances » (dépenses à valider), lues « {n} à traiter ». Menu réduit : 72 px, icônes, pastilles et panneau flottant.

**Téléphone**

- Barre d'onglets : « Accueil », « Actions », « Actualités », « Messages », « Plus ». Pour un trésorier : « Accueil », « Caisse », « Cotisations », « Rapports », « Plus ».
- Écran « Plus » : profil ; « Contenu du site » (« Constat et résultats » avec « 1 à confirmer ») ; « Finances » (« Caisse » avec « 2 à valider », « Cartes de membre » avec « 10 à générer ») ; « Réglages » (« Paramètres du site » avec « 2 à compléter ») ; « Voir le site », « Se déconnecter ».

#### User Scenarios & Testing

*Test indépendant* : réduire le menu, changer de page, recharger ; il reste réduit.

1. **Quand** j'ouvre une page, **alors** son menu est ouvert et sa ligne est repérée ; un seul menu est ouvert à la fois.
2. **Quand** le menu est réduit, **alors** survoler une icône ou l'atteindre au clavier ouvre ses pages.
3. **Quand** la fenêtre fait 1300 px ou moins, **alors** le menu est réduit d'office. « Se déconnecter » ferme la session et affiche la page de connexion.

#### Requirements

- **FR-001** : L'état réduit DOIT être mémorisé sur l'appareil (`cjd-bo-menu-reduit`).
- **FR-002** : Les pastilles DOIVENT se mettre à jour après chaque action, sans recharger la page.
