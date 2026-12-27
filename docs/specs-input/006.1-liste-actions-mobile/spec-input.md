### SPEC 006.1 — Vue « Actions »

**Spec parente** SPEC 006 (US2, US4, US5) · **Branche** `032-vues-contenu-site` · **Priorité** P1 · **Dépend de** 006, 011.2 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Actions | BO-PC-Actions |

#### Contenu de la vue

**Ordinateur**

- En-tête « Actions », « Ce que le club a fait, année par année », bouton « Nouvelle action ».
- Un onglet par année scolaire qui contient des actions, puis « Toutes ». Filtres « Statut » (« Publié », « Brouillon ») et « Version arabe » (« Complet », « À compléter »). Recherche « Titre ou lieu ». Rappel « L'action à la une reste en tête ». Une poignée « Glisser pour déplacer » devant chaque ligne, sauf l'action à la une, dans l’ordre du site.
- Colonnes : « Ordre », « Action » (photo, titre, pastille « À la une »), « Statut » (avec un point orange « Modifications non publiées » si besoin), « Version arabe », « Date » (masquée quand la fiche est ouverte).
- Sélection : « Repasser en brouillon ».
- Fiche : photo, lieu et date, statut, « À la une », « Modifié par {nom} · {date} », « Modifications non publiées » avec « Publier » si besoin, « La description en arabe est vide. » si besoin ; interrupteur « Mettre en avant » ; « Position sur le site », « Année » ; « Monter », « Descendre » ; « Historique », « Supprimer » ; en bas « Dépublier » ou « Publier », et « Modifier ».
- Texte sous « Mettre en avant » : « Grand format, en tête de {année}. » si elle est à la une ; « Remplacerait « {titre} ». » si une autre l'est ; sinon « Aucune action à la une cette année. »

**Téléphone** : titre « Actions », bouton « Nouvelle » ; années ; une carte par action avec statut et « AR incomplet » ; « Le site affiche les actions publiées de l'année choisie. Touchez une action pour la modifier. »

#### Messages

« Action publiée », « Action repassée en brouillon », « À la une de {année} », « Retirée de la une », « Ordre mis à jour sur le site », « Modifications publiées », « Action supprimée », « À compléter avant de publier : textes en français et photo ». Tous annulables 8 secondes, sauf le dernier.

#### User Scenarios & Testing

*Test indépendant* : mettre une action à la une, la dépublier ; le site suit.

1. **Quand** j'active « Mettre en avant », **alors** l'action passe en tête de son année et l'ancienne redevient une carte normale.
2. **Étant donné** l'action à la une, **alors** « Monter » et « Descendre » sont absents.
3. **Quand** je publie une action sans titre, sans description ou sans photo en français, **alors** l'éditeur s'ouvre avec le message.
4. **Quand** je clique « Supprimer », **alors** la fiche demande « Supprimer cette action ? » et prévient : « « {titre} » disparaît du site, en français et en arabe. Pour la retirer sans la perdre, repassez-la plutôt en brouillon. Réservé aux administrateurs, inscrit au journal. », puis « Retour » ou « Supprimer l'action ».
5. **Quand** je touche une carte au téléphone, **alors** l'éditeur s'ouvre (SPEC 006.3).
6. Quand je fais glisser une ligne sur ordinateur, ou que j’utilise les flèches haut et bas sur sa poignée, alors l’ordre du site change dans la même année et je peux annuler pendant 8 secondes.

#### Différences

- Au téléphone, « Mettre en avant », l'historique et la suppression sont dans l'éditeur. L'ordre et « Dépublier » n'y sont pas : à ajouter.

#### Requirements

- **FR-001** : Il DOIT y avoir au plus une action à la une par année.
- **FR-002** : « Supprimer » DOIT être réservé aux administrateurs.
