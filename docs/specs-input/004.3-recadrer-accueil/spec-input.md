### SPEC 004.3 — Vue « Recadrer la photo d'accueil »

**Spec parente** SPEC 004 (US3), SPEC 003.1 · **Branche** `032-vues-contenu-site` · **Priorité** P2 · **Dépend de** 003.1 · **Accès** comme la SPEC 004.2

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Recadrage | BO-PC-Page-Recadrage |

#### Contenu de la vue

**Ordinateur** : écran commun de la SPEC 003.1, au format 1,35:1. L'aperçu montre « Le haut de la page, largeur 1440 » et « La photo de plus près » ; en « Téléphone », « Le haut de la page, sur téléphone ».

**Téléphone** : choix « Page d'accueil » ou « Actualité » ; photo et « {format} · glissez l'image pour la placer » ; « Zoom · {n} % » ; quatre flèches ; « Centrer », « Réinitialiser » ; « Aperçu » ; « L'original est gardé : le recadrage peut être changé plus tard. » ; « Annuler », « Appliquer le recadrage ».

#### Messages

« Cadrage prêt : publiez la page pour le mettre en ligne ».

#### User Scenarios & Testing

*Test indépendant* : zoomer, déplacer, basculer en arabe, valider ; la page d'accueil reprend ce cadrage.

1. **Quand** je déplace ou zoome, **alors** les aperçus suivent.
2. **Quand** je valide, **alors** je reviens à l'édition ; le site change seulement après « Publier ».

#### Différences

- Le téléphone annonce « Bannière d'accueil · 16:9 », l'ordinateur utilise 1,35:1 (1,4:1 pour l'aperçu téléphone). Retenu : 1,35:1.
- Au téléphone, l'aperçu ne montre pas la vraie page du site : à aligner sur l'ordinateur.
