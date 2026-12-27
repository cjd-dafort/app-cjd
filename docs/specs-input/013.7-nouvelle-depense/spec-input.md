### SPEC 013.7 — Vue « Nouvelle dépense »

**Spec parente** SPEC 013 (US2, US3) · **Branche** `035-vues-caisse` · **Priorité** P1 · **Dépend de** 013.6, 011.3

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Operation` (type « Dépense ») | BO-PC-Operation |

#### Contenu de la vue

- « Montant », « Date », « Compte », « Catégorie » (« Cours et fournitures », « Transport », « Restauration », « Communication », « Fonctionnement », « Frais financiers », « Autres dépenses »), « Payé à », « Libellé », « Justificatif », bouton « Enregistrer la dépense ».
- **Ordinateur** : justificatif « Obligatoire » avec la zone « Glissez une image ou un PDF ici », « ou cliquez pour choisir un fichier » (autre fichier : « Choisissez une image ou un PDF »), puis « Remplacer », « Retirer » ; « Effet sur le compte » ; au-dessus du seuil : « Au-dessus de 5 000 MRU : un autre administrateur doit valider cette dépense. » ; « Annuler », « Enregistrer et saisir une autre ».
- **Téléphone** : « Au-delà de 5 000 MRU, la dépense sera validée par un administrateur avant d'entrer dans les rapports. » ; justificatif « (obligatoire) » avec la photo prise, « Reprendre », « Retirer ».

#### Messages

« Dépense envoyée pour validation » au-dessus du seuil, sinon « Opération enregistrée ». Raisons du blocage, dans cet ordre : « Indiquez un montant », « Solde insuffisant », « Justificatif manquant », « Indiquez un libellé ». Dans l'encadré : « Ajoutez un justificatif pour enregistrer la dépense. », « Le solde du compte deviendrait négatif. »

#### User Scenarios & Testing

*Test indépendant* : saisir 8 500 MRU avec un reçu ; la dépense apparaît « À valider ».

1. **Étant donné** exactement 5 000 MRU, **alors** aucune validation n'est demandée ; à 5 001, elle l'est.
2. **Étant donné** aucun justificatif, **alors** l'enregistrement est bloqué.
3. **Étant donné** un solde insuffisant, **alors** l'enregistrement est bloqué.

#### Différences

- L'effet sur le compte et les blocages manquent au téléphone : à ajouter.

#### Non dessiné

- Dépense sans justificatif possible, avec motif (SPEC-013/FR-005) : dans la maquette, le justificatif est toujours obligatoire.

#### Requirements

- **FR-001** : Le seuil DOIT venir du paramètre, 5 000 MRU par défaut ; la validation est demandée **au-dessus** du seuil.
- **FR-002** : Le justificatif DOIT être une image ou un PDF de 10 Mo au plus.
