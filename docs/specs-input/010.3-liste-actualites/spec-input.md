### SPEC 010.3 — Vue « Actualités »

**Spec parente** SPEC 010 (US3) · **Branche** `032-vues-contenu-site` · **Priorité** P2 · **Dépend de** 010, 011.2 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Actualites | BO-PC-Actualites |

#### Contenu de la vue

**Ordinateur**

- En-tête « Actualités », « Publiées en français et en arabe », bouton « Nouvelle actualité ».
- Onglets « Toutes », « Publiées », « Programmées », « Brouillons ». Filtre « Version arabe ». Recherche « Titre ou résumé ».
- Colonnes : « Titre » (avec photo ; « [Sans titre] » si vide), « Statut », « Version arabe », « Date ». La plus récente en premier.
- Sélection : « Repasser en brouillon ».
- Fiche : « Modifié par {nom}, {jour} » ; « Aperçu du partage » (photo, titre, résumé, « [DOMAINE]/fr/actualites ») ; « Date affichée », « Français », « Arabe » (« Complet » ou « À compléter ») ; publiée : « Partager », « Dépublier », « Modifier » ; sinon « Publier », « Modifier ».

**Téléphone** : bouton « Nouvelle » ; « Toutes ({n}) », « Publiées ({n}) », « Brouillons ({n}) » ; photo, titre, statut, date ou « Pas de date » ; « Le site affiche les 3 dernières actualités publiées. Les brouillons ne sont visibles que dans le backoffice. »

#### Messages

« Actualité publiée », « Actualité repassée en brouillon » : annulables 8 secondes. « Lien de partage copié », « À compléter avant de publier : textes en français et photo ».

#### User Scenarios & Testing

*Test indépendant* : ouvrir une actualité publiée, copier son lien, la dépublier.

1. **Quand** je clique « Partager », **alors** le lien public est copié.
2. **Quand** je publie une actualité incomplète, **alors** l'éditeur s'ouvre avec le message.
3. **Quand** je dépublie, **alors** elle quitte le site et sa page répond 404.

#### Différences

- Le téléphone n'a pas l'onglet « Programmées » ni le partage : à ajouter.

#### Non dessiné

- Date et heure d'une actualité programmée dans la liste.
