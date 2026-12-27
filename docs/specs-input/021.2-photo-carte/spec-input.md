### SPEC 021.2 — Vue « Photo de la carte »

**Spec parente** SPEC 021 (US1, scénario 4), SPEC 003.1 · **Branche** `021.2-photo-carte` · **Priorité** P2 · **Dépend de** 021.1, 003.1

| Téléphone | Ordinateur |
|---|---|
| `PhotoMembre`, ouvert depuis `BO-Mobile-Carte` | recadrage ouvert depuis la fiche de `BO-PC-Cartes` |

#### Contenu de la vue

**Sur la carte** : sans photo, « Ajouter une photo » dans l'emplacement ; avec photo, « Modifier la photo ».

**Téléphone**, feuille « Ajouter une photo » ou « Modifier la photo »

- Choix : « Prendre une photo », « Choisir dans la galerie », « Prenez le visage de face, bien éclairé. Vous pourrez recadrer juste après. »
- Recadrage 4:5 : « Zoomez, puis glissez la photo pour placer le visage dans le cadre », « Zoom · {n} % » (100 à 300), quatre flèches, « Choisir une autre photo ».
- « Le code de vérification ne change pas. La carte déjà imprimée reste valable, avec l'ancienne photo. »
- « Supprimer la photo », « Enregistrer la photo ».

**Ordinateur** : écran commun de la SPEC 003.1, au format 4:5, avec « Aperçu de la carte » et « La carte, recto » ; « Le code de vérification ne change pas. Une carte déjà imprimée reste valable, avec l'ancienne photo. »

#### Messages

- Téléphone : « Photo enregistrée. Le code reste le même : téléchargez à nouveau la carte pour l'imprimer. »
- Ordinateur : « Photo enregistrée : téléchargez à nouveau la carte pour l'imprimer », « Photo retirée : la carte affichera les initiales » ; annulables 8 secondes.
- Erreurs au téléphone : « Ce fichier n'est pas une photo JPG, PNG ou WebP. Choisissez-en un autre. », « Cette photo dépasse 5 Mo. Choisissez une photo plus légère. », « La photo n'a pas pu être lue. Réessayez. » Sur ordinateur : « Choisissez une image JPG, PNG ou WebP », « Cette image ne s'ouvre pas. Essayez-en une autre. »

#### User Scenarios & Testing

*Test indépendant* : ajouter une photo à une carte sans photo ; la carte et la liste l'affichent.

1. **Quand** je choisis une photo, **alors** le recadrage s'ouvre tout de suite.
2. **Quand** je clique « Retirer » sur ordinateur, **alors** les initiales reviennent et je peux annuler pendant 8 secondes.
3. **Quand** je touche « Supprimer la photo » au téléphone, **alors** « Supprimer la photo ? » dit : « La carte affichera les initiales {initiales} à la place. Vous pourrez ajouter une nouvelle photo à tout moment. »

#### Différences

- La limite de 5 Mo n'est annoncée qu'au téléphone. Retenu : 5 Mo partout.

#### Requirements

- **FR-001** : Changer la photo NE DOIT PAS changer le code de la carte.
- **FR-002** : La photo DOIT rester dans l'espace privé.
