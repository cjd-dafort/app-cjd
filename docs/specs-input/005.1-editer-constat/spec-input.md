### SPEC 005.1 — Vue « Constat et résultats »

**Spec parente** SPEC 005 · **Branche** `032-vues-contenu-site` · **Priorité** P1 · **Dépend de** 005, 011.3 · **Accès** administrateur, éditeur (matrice de la SPEC 001.4)

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Constat | BO-PC-Constat |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Annuler », « Enregistrer », « Publier ». Langues, et pastille « 1 chiffre à confirmer ».
- « Titre de la section ».
- « Chiffres de départ », « Affichés en très grand, 2 maximum » : « Valeur », « Libellé français » ou « Libellé arabe », « Retirer ce chiffre » ; « Ajouter un chiffre » tant qu'il y en a moins de 2.
- « Premiers résultats », « Dans l'ordre du site, 4 maximum » : poignée « Glisser pour déplacer », « Admis », « Sur », libellé, « Monter », « Descendre », « Retirer ce résultat » ; « Ajouter un résultat » tant qu'il y en a moins de 4.
- « Aperçu en direct » à droite.

**Téléphone** : pastille « 1 à confirmer » ; langues ; « Titre de la section » ; « Chiffres de départ » (« 2 maximum ») avec « Valeur » et « Libellé » ; « Premiers résultats » (« Maintenez pour réordonner ») avec « Admis », « Sur » ; « Nombre d'admis à confirmer avant publication. » ; « + Ajouter un résultat » ; « Aperçu », « Publier ».

#### Messages

« Brouillon enregistré », « Constat publié ». Raison du blocage : « Un chiffre reste à confirmer ». Sous la liste : « Un nombre d'admis reste à confirmer. La publication est bloquée jusque-là. »

#### User Scenarios & Testing

*Test indépendant* : remplacer `[57]` par un nombre, publier, le voir sur le site.

1. **Étant donné** un nombre d'admis vide ou entre crochets, **alors** son champ est orange, la pastille s'affiche et « Publier » est grisé ; « Enregistrer » reste possible.
2. **Quand** je le remplace par un nombre, **alors** la pastille disparaît et « Publier » se débloque.
3. **Quand** j'ajoute, déplace ou retire une ligne, **alors** l'aperçu suit.

#### Différences

- Manquent au téléphone : « Enregistrer », « Monter » et « Descendre », le retrait d'une ligne, l'aperçu en direct. À ajouter.

#### Non dessiné

- Nombre d'admis supérieur au total.

#### Requirements

- **FR-001** : Les nombres DOIVENT être communs aux deux langues ; seuls le titre et les libellés sont traduits.
- **FR-002** : L'ordre DOIT pouvoir changer sans glisser.
