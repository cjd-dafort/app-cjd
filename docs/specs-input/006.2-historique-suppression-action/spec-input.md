### SPEC 006.2 — Vue « Historique d'une action »

**Spec parente** SPEC 006 · **Branche** `032-vues-contenu-site` · **Priorité** P2 · **Dépend de** 006.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Action-Historique | BO-PC-Action-Historique |

#### Contenu de la vue

- Versions de la plus récente à la plus ancienne : statut, changement, date, heure et auteur (« Photo recadrée · 2 résultats ajoutés », « 12 oct. 2026 à 18:02 · Fatoumata N'Diaye »).
- Repères : « Version de travail » et « Non publiée » ; « Publiée » et « En ligne » ; « Brouillon ».
- « Restaurer » sur chaque ancienne version au téléphone ; sur ordinateur, « Restaurer cette version » dans le détail de la version choisie.
- « « Restaurer » recopie une ancienne version dans la version de travail. Rien n'est publié avant « Publier ». »
- **Téléphone** : titre « Historique ». **Ordinateur** : « Historique de l'action », fil d'Ariane et bouton « Retour à l'édition » ; à gauche les versions, à droite le détail de la version choisie : changement, « Titre », « Titre en arabe », « Photo », « Résultats ».

#### User Scenarios & Testing

*Test indépendant* : restaurer une ancienne version ; le site ne change pas avant « Publier ».

1. **Quand** je clique « Restaurer », **alors** cette version est recopiée dans la version de travail. Sur ordinateur, « Restaurer la version du {date} ? » prévient d’abord : « Elle remplace la version de travail. Celle-ci reste dans l’historique, et le site ne change pas. », puis « Version restaurée dans la version de travail » s’affiche, annulable 8 secondes.
2. **Étant donné** la version de travail ou la version en ligne, **alors** « Restaurer » n'est pas proposé.

#### Non dessiné

- Au téléphone : confirmation avant de remplacer une version de travail non publiée ; message après la restauration.

#### Requirements

- **FR-001** : Chaque enregistrement et chaque publication DOIVENT créer une version.
- **FR-002** : Une restauration NE DOIT effacer aucune version.
