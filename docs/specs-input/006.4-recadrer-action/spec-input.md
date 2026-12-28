### SPEC 006.4 — Vue « Recadrer la photo d'une action ou d'une actualité »

**Spec parente** SPEC 006, SPEC 010, SPEC 003.1 · **Branche** `032-vues-contenu-site` · **Priorité** P2 · **Dépend de** 003.1 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Action-Recadrage` (action), `BO-Mobile-Recadrage` (actualité) | BO-PC-Action-Recadrage |

#### Contenu de la vue

**Ordinateur** : écran commun de la SPEC 003.1. Aperçu d'une action : « À la une, en tête de l'année » (16:9, si elle est à la une) et « En carte, taille réelle » (12:7) ; en « Téléphone », « Sur téléphone, taille réelle ». Aperçu d'une actualité : « Dans la liste des actualités, taille réelle ».

**Téléphone** : « Recadrer la photo » et « Appliquer » ; photo d'origine et cadre ; « Zoom », quatre flèches, « Centrer » ; « Glissez le cadre du doigt, réglez le zoom avec le curseur. » ; « Bande visible sur téléphone : la carte mobile est un peu plus étroite en hauteur. » ; « Rendu sur le site, en direct » avec le grand format ou la carte, en « Téléphone » ou « Ordinateur » ; « « Appliquer » met à jour le brouillon. Le site change seulement après « Publier ». »

#### Messages

« Cadrage prêt : enregistrez pour le garder ».

#### User Scenarios & Testing

*Test indépendant* : cadrer une action à la une ; la carte et le grand format du site reprennent le cadrage.

1. **Quand** je déplace la photo, **alors** les aperçus suivent, avec les textes en cours de saisie.
2. **Quand** je valide, **alors** je reviens à l'éditeur ; le site change après publication.

#### Différences

- Le téléphone annonce « Image d'une actualité · 3:2 », l'ordinateur utilise 12:7. Retenu : 12:7.

#### Requirements

- **FR-001** : Le cadre DOIT être en 16:9 pour l'action à la une et en 12:7 sinon ; un seul cadrage est enregistré.
