### SPEC 007.3 — Vue « Bureau »

**Spec parente** SPEC 007 (US1) · **Branche** `033-vues-bureau-partenaires` · **Priorité** P1 · **Dépend de** 007, 011.2 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Bureau` (onglet « Bureau · {n} ») | BO-PC-Bureau |

#### Contenu de la vue

**Ordinateur**

- En-tête « Bureau et partenaires », « Les changements sont publiés immédiatement sur le site », lien « Voir sur le site », bouton « Ajouter un membre ».
- Rubriques « Bureau », « Partenaires », « Textes « Devenir partenaire » ». Onglets « Bureau actuel » et « Anciens ». Recherche « Nom ou fonction ».
- Colonnes : « Ordre » (avec la poignée « Glisser pour déplacer »), « Membre » (portrait et nom), « Fonction », « Fonction en arabe » (masquée quand la fiche est ouverte), « Statut ».
- Sélection : « Passer en « Ancien » ».

**Téléphone** : onglets « Bureau · {n} » et « Partenaires · {n} » ; « Maintenez une ligne pour changer l'ordre d'affichage. » ; portrait, nom, fonctions française et arabe ; « + Ajouter un membre » ; « Anciens membres ({n}) ».

#### Messages

« Passés en « Ancien », retirés du site », « Ordre mis à jour sur le site » ; annulables 8 secondes.

#### User Scenarios & Testing

*Test indépendant* : changer l'ordre de deux membres ; le site suit.

1. **Quand** je clique sur un membre, **alors** sa fiche s'ouvre (SPEC 007.1).
2. **Quand** je change de rubrique, **alors** le bouton devient « Ajouter un membre » ou « Ajouter un partenaire » ; il est absent dans la rubrique des textes.
3. **Quand** je fais glisser une ligne par sa poignée sur ordinateur (ou flèches haut et bas sur la poignée), ou que je la maintiens et la déplace au téléphone, **alors** l'ordre du site change.

#### Requirements

- **FR-001** : L'ordre DOIT aussi pouvoir changer par « Monter » et « Descendre » (au téléphone : à ajouter à la maquette).
