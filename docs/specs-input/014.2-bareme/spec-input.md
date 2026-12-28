### SPEC 014.2 — Vue « Barème des cotisations »

**Spec parente** SPEC 014 (US4) · **Branche** `036-vues-membres-cotisations` · **Priorité** P1 · **Dépend de** 014, 011.3 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Bareme | BO-PC-Bareme |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Annuler », « Enregistrer ».
- « Exercice » avec « Du 1er septembre au 31 août. » ; « Périodicité » (« Mensuelle », « Annuelle ») avec « À confirmer par le bureau. »
- Tableau : « Catégorie », « Cotisants », « Montant par mois » (ou « Montant par an »), « Attendu ». Lignes : « Étudiant·e », « Membre actif », « Bureau », « Sympathisant ».
- « Effet du barème » : total « attendus par mois, pour 41 cotisants », « Soit {montant} MRU sur un exercice complet. »
- « Un nouveau montant vaut pour les périodes à venir. Celles déjà dues ou payées gardent l'ancien. », « Les 2 membres exemptés ne sont pas comptés. Une exemption se règle sur la fiche du membre. »

**Téléphone** : pastille « Administrateur » ; « Exercice », « Périodicité », « Catégorie », « Montant par mois » ; « Montants d'exemple à confirmer. » ; « Un nouveau montant s'applique aux périodes à venir. Les périodes déjà dues ou payées gardent l'ancien montant. » ; bouton « Enregistrer le barème ».

#### Messages

« Barème enregistré pour les périodes à venir ». Raisons du blocage : « Aucune modification », « Un montant manque ». Sous le tableau : « Chaque catégorie doit avoir un montant. »

#### User Scenarios & Testing

*Test indépendant* : passer les étudiants de 500 à 300 MRU (20 cotisants) ; l'attendu du mois baisse de 4 000.

1. **Quand** je change un montant, **alors** l'attendu et l'effet sont recalculés avant l'enregistrement.
2. **Quand** je choisis « Annuelle », **alors** la colonne devient « Montant par an » et l'effet « attendus par an ».
3. **Étant donné** un montant vide ou à zéro, **alors** l'enregistrement est bloqué.

#### Différences

- Le nombre de cotisants, l'attendu et l'effet manquent au téléphone : à ajouter.

#### Non dessiné

- Changement de périodicité en cours d'exercice (point ouvert n° 21).

#### Requirements

- **FR-001** : Les périodes déjà dues ou payées DOIVENT garder l'ancien montant.
