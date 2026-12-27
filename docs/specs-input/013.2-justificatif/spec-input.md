### SPEC 013.2 — Vue « Justificatif »

**Spec parente** SPEC 013 (FR-005, FR-012) · **Branche** `035-vues-caisse` · **Priorité** P1 · **Dépend de** 013.6

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Justificatif` (plein écran) | `BO-PC-Justificatif` (dans la fiche) |

#### Contenu de la vue

**Téléphone** : « Fermer », « Justificatif · 1 sur 1 » ; image sur fond sombre ; libellé, montant, nom du fichier et « pincez pour zoomer » ; « Agrandir », « Pivoter », « Télécharger ».

**Ordinateur** : montant et statut restent en haut ; image à la place des détails ; nom du fichier ; « Agrandir », « Pivoter », « Télécharger » ; « Revenir aux détails ». « Agrandir » ouvre le reçu sur toute la page, avec « Pivoter », « Télécharger » et « Fermer ». Pour une dépense à valider, « Refuser » et « Valider » restent visibles.

#### User Scenarios & Testing

*Test indépendant* : ouvrir le reçu d'une dépense à valider et la valider sans changer de page.

1. **Quand** je clique « Voir le justificatif », **alors** il s'affiche dans la fiche, sous le montant.
2. **Quand** je clique « Revenir aux détails », **alors** les détails reviennent. « Pivoter » tourne l’image d’un quart de tour, aussi en grand ; « Fermer » ou « Échap » ramène du grand format à la fiche.

#### Différences

- Aucune sur les actions ; le zoom se fait en pinçant au téléphone, avec « Agrandir » sur ordinateur.

#### Non dessiné

- Plusieurs justificatifs pour une opération ; fichier PDF ; fichier illisible.

#### Requirements

- **FR-001** : Le fichier NE DOIT jamais être servi par une adresse publique.
