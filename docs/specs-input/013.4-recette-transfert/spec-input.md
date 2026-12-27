### SPEC 013.4 — Vue « Nouvelle recette »

**Spec parente** SPEC 013 (US2) · **Branche** `013.4-recette-transfert` · **Priorité** P1 · **Dépend de** 013.6, 011.3

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Operation` (type « Recette ») | BO-PC-Recette |

#### Contenu de la vue

**Commun** : type « Recette », « Dépense », « Transfert » ; « Montant » ; « Date » ; « Compte » (« Espèces », « Bankily », « Masrvi », « Compte bancaire ») ; « Catégorie » (« Dons », « Cotisations », « Subventions », « Autres recettes ») ; « Donateur » ; « Libellé » ; « Don anonyme » et « Nom cité dans le bilan public » ; « Justificatif » ; bouton « Enregistrer la recette ».

**Ordinateur**

- En-tête : « Annuler », « Enregistrer et saisir une autre », « Enregistrer la recette ».
- « Le montant d'un don n'est jamais publié, même si le nom est cité. » et « Seulement avec l'accord du donateur. »
- Justificatif « Conseillé » : « Choisir un fichier », « Image ou PDF », puis « Remplacer » et « Retirer ».
- « Effet sur le compte » : « {compte} aujourd'hui », « Recette », « {compte} après ».

**Téléphone** : « Le montant n'est jamais publié » ; justificatif « (conseillé : capture du transfert) » avec « Ajouter une photo », puis « Reprendre » et « Retirer ».

#### Messages

« Opération enregistrée », « Enregistrée, saisissez la suivante ». Raisons du blocage : « Indiquez un montant », « Indiquez un libellé ».

#### User Scenarios & Testing

*Test indépendant* : saisir un don anonyme de 10 000 MRU sur Bankily ; le solde augmente de 10 000.

1. **Quand** j'active « Don anonyme », **alors** le champ « Donateur » disparaît et « Nom cité dans le bilan public » se désactive ; l'inverse est vrai aussi.
2. **Quand** je change de type, **alors** le montant et la date sont gardés.
3. **Quand** je clique « Enregistrer et saisir une autre », **alors** le formulaire se vide en gardant le type.

#### Différences

- « Effet sur le compte » et « Enregistrer et saisir une autre » manquent au téléphone : à ajouter.

#### Non dessiné

- Choix de la subvention pour « Subventions » ; renvoi vers « Encaisser une cotisation » pour « Cotisations » ; doublon possible ; date future ou d'un mois clôturé ; reçu proposé après un don. Les deux choix du donateur s'affichent pour toutes les catégories : à limiter aux dons.

#### Requirements

- **FR-001** : « Don anonyme » et « Nom cité dans le bilan public » DOIVENT être désactivés au départ et s'exclure.
