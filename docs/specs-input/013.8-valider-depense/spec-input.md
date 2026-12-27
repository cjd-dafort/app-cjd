### SPEC 013.8 — Vue « Valider une dépense »

**Spec parente** SPEC 013 (US3) · **Branche** `035-vues-caisse` · **Priorité** P1 · **Dépend de** 013.6, 013.2 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Validation | `BO-PC-Validation` (onglet « À valider », fiche ouverte) |

#### Contenu de la vue

**Ordinateur** : fiche de la caisse avec « Saisie par » (« Dialla Camara · trésorière »), « Saisie » (« aujourd’hui à 09:12 »), « Solde après » (« 9 900 MRU »), « Voir le justificatif », « Au-dessus de 5 000 MRU, un administrateur différent de l'auteur valide la dépense. », puis « Historique » (« 09:12 — Saisie par Dialla Camara avec justificatif. », « 09:12 — Mise en attente : montant ≥ seuil de 5 000 MRU ; administrateurs notifiés. », et la décision une fois prise) ; en bas « Refuser » et « Valider ».

**Téléphone** : « Dépense à valider » ; montant, libellé, statut ; « Catégorie », « Compte », « Date », « Payé à », « Saisie par » ; « Justificatif » à toucher pour l'agrandir ; « Seuil de validation : 5 000 MRU. Une dépense ne peut pas être validée par la personne qui l'a saisie. » ; « Refuser », « Valider ».

#### Messages

- Ordinateur : « Dépense validée » et « Dépense refusée : {motif} », annulables 8 secondes.
- Téléphone : « Validée par {nom}, aujourd'hui à {heure}. » et « Refusée — Dialla est prévenue. » avec le motif.

#### User Scenarios & Testing

*Test indépendant* : valider une dépense, annuler, puis la refuser avec un motif.

1. **Quand** je valide, **alors** la dépense passe « Validée » et quitte l'onglet « À valider », dont le nombre baisse.
2. **Quand** je clique « Refuser » sur ordinateur, **alors** « Refuser cette dépense ? » prévient : « Dialla Camara est prévenue avec le motif. La dépense ne comptera pas dans les rapports. » ; je choisis un « Motif (obligatoire) » : « Justificatif illisible ou absent », « Montant à corriger », « Dépense non prévue », et une « Précision (facultatif) » ; puis « Retour » ou « Refuser la dépense ».
3. **Quand** je touche « Refuser » au téléphone, **alors** « Motif du refus (obligatoire) » s'ouvre et le bouton devient « Confirmer le refus ».

#### Différences

- Motif : liste et précision facultative sur ordinateur, texte libre au téléphone. Retenu : l’ordinateur.
- L'annulation pendant 8 secondes manque au téléphone : à ajouter.

#### Non dessiné

- Ma propre dépense, où « Valider » doit être absent ; dépense déjà traitée par un autre administrateur.

#### Requirements

- **FR-001** : L'API DOIT refuser (403) la validation par l'auteur.
- **FR-002** : Une dépense refusée NE DOIT PAS compter dans les rapports.
- **FR-003** : Validation, refus et annulation DOIVENT être inscrits au journal.
