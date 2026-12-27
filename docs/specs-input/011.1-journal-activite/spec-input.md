### SPEC 011.1 — Vue « Journal d'activité »

**Spec parente** SPEC 011 (US2, FR-003) · **Branche** `030-vues-menu-tableau-de-bord` · **Priorité** P2 · **Dépend de** 011, 011.2 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Journal | BO-PC-Journal |

#### Contenu de la vue

**Ordinateur**

- En-tête « Journal d'activité », « Conservé 24 mois · réservé aux administrateurs ».
- Onglets « Tout », « Finances », « Contenu et messages », « Comptes et connexions ». Filtres « Personne », « Domaine », « Période » (« Aujourd'hui », « 7 derniers jours », « 30 derniers jours »). Recherche « Nom, montant, n° de carte… ».
- Colonnes : « Quand », « Personne », « Action », « Détail », « Domaine ». Sélection : « Exporter la sélection ».
- Fiche : personne et action, date ; « Avant » et « Après » pour une modification ; « Élément », « Domaine », « Personne » ; « Une ligne du journal ne peut être ni modifiée ni supprimée. » ; « Fermer » et « Voir dans {vue} », absent pour une connexion.

| Onglet | Domaines |
|---|---|
| « Finances » | « Caisse », « Cotisations », « Cartes », « Rapports » |
| « Contenu et messages » | « Contenu », « Messages » |
| « Comptes et connexions » | « Utilisateurs », « Connexion » |

**Téléphone** : filtres « Toutes les personnes », « Tous les domaines », « 30 derniers jours » ; activités groupées par jour ; modification écrite « Boubou Camara : Éditeur → Trésorier » ; « Conservé 24 mois. Réservé aux administrateurs. »

#### User Scenarios & Testing

*Test indépendant* : changer un rôle ; la ligne apparaît avec l'ancienne et la nouvelle valeur.

1. **Quand** je clique sur une ligne, **alors** sa fiche s'ouvre avec le lien vers la vue concernée.
2. **Quand** j'exporte, **alors** l'export est lui-même inscrit au journal.

#### Différences

- Période : 30 jours seulement au téléphone, trois choix sur ordinateur. Retenu : proposer les trois partout.

#### Requirements

- **FR-001** : Une ligne du journal NE DOIT être ni modifiable ni supprimable.
- **FR-002** : Une modification DOIT montrer la valeur avant et après.
