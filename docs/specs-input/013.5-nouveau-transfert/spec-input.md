### SPEC 013.5 — Vue « Nouveau transfert »

**Spec parente** SPEC 013 (US4) · **Branche** `035-vues-caisse` · **Priorité** P1 · **Dépend de** 013.6, 011.3

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Operation` (type « Transfert ») | BO-PC-Transfert |

#### Contenu de la vue

- « Montant », « Date », « Depuis », « Vers », frais avec « Enregistrés comme dépense « Frais financiers ». », « Libellé », « Justificatif », bouton « Enregistrer le transfert ».
- **Ordinateur** : « Frais (facultatif) » ; « Effet sur le compte » avec « {compte} aujourd'hui », « Transfert et frais », « {compte} après » pour chacun des deux comptes.
- **Téléphone** : « Frais de l'opération » et « (facultatif) ».

#### Messages

« Opération enregistrée ». Raisons du blocage : « Indiquez un montant », « Solde insuffisant », « Deux comptes identiques », « Indiquez un libellé ». Dans l'encadré : « Le solde du compte deviendrait négatif. », « Choisissez deux comptes différents. »

#### User Scenarios & Testing

*Test indépendant* : transférer 20 000 MRU de Bankily vers Espèces avec 100 de frais ; Bankily baisse de 20 100, Espèces monte de 20 000.

1. **Étant donné** le même compte au départ et à l'arrivée, **alors** l'enregistrement est bloqué.
2. **Étant donné** un solde de départ insuffisant, frais compris, **alors** l'enregistrement est bloqué.

#### Différences

- L'effet sur les comptes et les blocages manquent au téléphone : à ajouter.

#### Requirements

- **FR-001** : Un transfert NE DOIT compter ni en recette ni en dépense ; seuls ses frais sont une dépense.
