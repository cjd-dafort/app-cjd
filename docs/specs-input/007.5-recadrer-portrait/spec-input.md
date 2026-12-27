### SPEC 007.5 — Vue « Recadrer un portrait »

**Spec parente** SPEC 007, SPEC 003.1 · **Branche** `033-vues-bureau-partenaires` · **Priorité** P2 · **Dépend de** 003.1 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Recadrage` (à adapter au portrait) | BO-PC-Recadrage |

#### Contenu de la vue

**Ordinateur** : écran commun de la SPEC 003.1, avec un cadre rond et l'aide « Glissez la photo pour bien placer le visage. » L'aperçu montre « La section entière » avec le titre « Le bureau : six étudiants à la tête du club » (« المكتب التنفيذي: ستة طلاب يقودون النادي » en arabe) et tous les membres actifs, puis « Taille réelle » avec le portrait et ses voisins.

#### Messages

« Cadrage prêt : enregistrez la fiche pour le mettre en ligne ».

#### User Scenarios & Testing

*Test indépendant* : cadrer un portrait ; il apparaît ainsi sur le site après « Enregistrer ».

1. **Quand** je déplace la photo, **alors** le portrait change dans la section du site, avec le nom et la fonction en cours de saisie.
2. **Quand** je valide, **alors** je reviens à la fiche ; le site change après « Enregistrer ».

#### Différences

- Le téléphone n'a pas de mode portrait (seulement « Page d'accueil » et « Actualité ») : à dessiner.

#### Requirements

- **FR-001** : Le cadre DOIT être carré, affiché en cercle.
