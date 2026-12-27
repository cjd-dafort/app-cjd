### SPEC 007.1 — Vue « Membre du bureau »

**Spec parente** SPEC 007 (US1) · **Branche** `033-vues-bureau-partenaires` · **Priorité** P1 · **Dépend de** 007.3, 011.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Bureau-Membre | `BO-PC-Bureau-Membre` (fiche à droite de la liste) |

#### Contenu de la vue

**Ordinateur** : nom et « Position {n} sur le site » ou « Absent du site » ; portrait rond avec « Recadrer » et « Remplacer », ou initiales et « Ajouter une photo » ; « Nom », « Fonction en français », « Fonction en arabe », « Statut » (« Actif », « Ancien », avec « Années au bureau » pour un ancien) ; « Fiche membre liée (facultatif) », liste du registre, avec « Relie ce membre du bureau à sa fiche du registre (cotisations, carte). » ; « Monter », « Descendre » ; « Un membre « Ancien » disparaît du site et reste dans l'historique. » ; « Supprimer » ; en bas « Annuler » et « Enregistrer ».

**Ajout (ordinateur)** : titre « Nouveau membre », « Le nom est obligatoire. Sans photo, le site affiche les initiales. », bouton « Ajouter ».

**Téléphone** : « Modifier un membre » ; « Portrait (facultatif) » avec « Changer » et « Recadrer » ; « Nom », « Fonction », « الوظيفة », « Statut » avec « Affiché dans « Notre équipe » sur le site. » ou « Retiré du site, gardé dans « Anciens membres ». » ; « Fiche membre liée (facultatif) » avec « Relie ce membre du bureau à sa fiche du registre (cotisations, carte). » ; « Les changements sont publiés immédiatement sur le site, sans brouillon. » ; « Supprimer (administrateur) », « Annuler », « Enregistrer ».

#### Messages

« Ajouté et visible sur le site », « Enregistré et visible sur le site », « {nom} supprimé du site ».

#### User Scenarios & Testing

*Test indépendant* : ajouter un membre avec son nom seul ; le site affiche ses initiales.

1. **Quand** j'enregistre, **alors** le site change tout de suite, sans brouillon, et je peux annuler pendant 8 secondes.
2. **Quand** je choisis « Ancien », **alors** le membre quitte le site et passe dans l'onglet « Anciens ».
3. **Quand** je clique « Supprimer » sur ordinateur, **alors** la fiche prévient : « La personne et sa photo disparaissent du site et de l'historique. Pour garder l'historique, passez-la plutôt en « Ancien ». Réservé aux administrateurs, inscrit au journal. »
4. **Quand** je le fais au téléphone, **alors** « Supprimer ce membre ? » dit : « {nom} disparaît du site et de l'historique du bureau. Pour un départ normal, passez plutôt le membre en « Ancien ». », puis « Réservé aux administrateurs. L'action est inscrite au journal. »
5. **Étant donné** un nom vide ou aucun changement, **alors** le bouton est grisé.

#### Différences

- « Fiche membre liée » est une liste du registre sur ordinateur, un champ de texte au téléphone. Retenu : la liste.

#### Requirements

- **FR-001** : Seul le nom DOIT être obligatoire.
- **FR-002** : « Supprimer » DOIT être réservé aux administrateurs.
