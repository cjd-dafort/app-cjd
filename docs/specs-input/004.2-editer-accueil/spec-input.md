### SPEC 004.2 — Vue « Page d'accueil »

**Spec parente** SPEC 004 · **Branche** `032-vues-contenu-site` · **Priorité** P1 · **Dépend de** 004, 011.3 · **Accès** administrateur, éditeur (matrice de la SPEC 001.4)

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Page | BO-PC-Page |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Contenu et réglages du site · modifiée le 27 sept. », état « Publié » ou « Non enregistré », puis « Aperçu », « Annuler », « Enregistrer », « Publier ».
- Langues « Français » et « العربية », avec « FR complet » et « AR complet ».
- Champs en français : « Titre » ; « Mot mis en valeur, en or » avec « Doit apparaître tel quel dans le titre. » ; « Description de l'image » avec « Lue par les lecteurs d'écran. » ; « Texte d'introduction » et son compteur sur 220 ; « Bouton principal » ; « Bouton secondaire ».
- Champs en arabe : « العنوان », « الكلمة المميّزة », « وصف الصورة », « النص التمهيدي », « الزر الرئيسي », « الزر الثانوي ».
- À droite : « Aperçu en direct » du haut de la page, avec « Recadrer » et « Remplacer la photo ».

**Téléphone** : état « Publié » ; langues ; « Photo principale » avec « Changer la photo », « Recadrer » et « Commune aux deux langues. » ; « Titre », « Mot mis en valeur (en or) », « Texte d'introduction », « Bouton principal », « Bouton secondaire » (mêmes champs en arabe) ; en bas « Aperçu » et « Publier ».

#### Messages

- « Brouillon enregistré », « Page d'accueil publiée en français et en arabe », « Cadrage prêt : publiez la page pour le mettre en ligne ».
- Raisons du blocage : « Le mot en or manque dans le titre », « Texte d'introduction trop long », « Aucune modification ».
- Sous les champs : « Le mot mis en valeur ne se trouve pas dans le titre. Corrigez l'un des deux pour pouvoir publier. », « Le texte d'introduction dépasse 220 caractères. »

#### User Scenarios & Testing

*Test indépendant* : changer le titre, voir l'aperçu changer, publier, voir le site.

1. **Quand** je saisis, **alors** l'aperçu suit dans la langue choisie ; le mot en valeur y est en or.
2. **Quand** j'enregistre, **alors** le site ne change pas.
3. **Quand** je publie, **alors** le site change en français et en arabe.
4. **Étant donné** le mot en or absent du titre, ou plus de 220 caractères, dans la langue affichée, **alors** « Publier » est grisé avec la raison.
5. **Quand** je clique « Recadrer », **alors** la SPEC 004.3 s'ouvre et ma saisie est gardée.

#### Différences

- Manquent au téléphone : « Enregistrer », « Annuler », la description de l'image, le compteur et l'aperçu en direct. À ajouter.

#### Non dessiné

- Contrôle du mot en or et des 220 caractères dans l'autre langue que celle affichée : l'API DOIT vérifier les deux avant de publier.
- Version arabe incomplète.

#### Requirements

- **FR-001** : L'aperçu DOIT utiliser le composant du site public.
- **FR-002** : La photo DOIT être commune aux deux langues.
