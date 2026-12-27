### SPEC 014.6 — Vue « Encaisser une cotisation »

**Spec parente** SPEC 014 (US2) · **Branche** `036-vues-membres-cotisations` · **Priorité** P1 · **Dépend de** 014.5, 013, 011.3

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Encaissement | BO-PC-Encaissement |

#### Contenu de la vue

**Ordinateur**

- « Membre » : recherche « Nom ou numéro », sept membres au plus avec « {montant} MRU dus » ou « À jour », puis « {n} autres : précisez la recherche » ou « Aucun membre trouvé ».
- « Périodes de {nom} » : 12 mois, « Payé », « 500 dus », « Reste 200 », « Avance 500 », « À venir ». « Cliquez un mois à venir pour le payer d'avance. Barème : [500] MRU par mois, à confirmer. »
- « Montant reçu », « Date », « Reçu sur le compte », « Note (facultatif) ».
- « Récapitulatif » : total, « Exercice », « Périodes », « Dû », « Compte », « Après paiement » (« À jour jusqu’en {mois} », « Partiel · reste {montant} MRU » ou « En retard · reste {montant} MRU ») ; interrupteur « Envoyer le reçu sur WhatsApp » (« Dans la langue du membre ») ; « Une recette « Cotisations » est créée dans la caisse et le reçu est numéroté. »
- Bouton « Encaisser {montant} MRU ».

**Téléphone** : mêmes blocs, avec « Membres en retard » proposés, « Périodes couvertes », « Paiement », « Dû pour {périodes} » ; bouton « Encaisser {montant} MRU » ou « Choisissez une période ».

#### Après l'encaissement

- Ordinateur : « Cotisation encaissée », « {montant} MRU encaissés pour {nom} », la nouvelle situation du membre (« À jour jusqu’en {mois} »…), « Recette créée dans la caisse. » avec « Le reçu est prêt à partir sur WhatsApp. » ou « Le reçu n'a pas été envoyé. » ; « Reçu PDF », « Encaisser un autre membre ».
- Téléphone : « Cotisation encaissée », « Recette créée », « Reçu », « À jour jusqu'en {mois} » ou « Partiel · reste {montant} MRU » ; « Reçu PDF », « WhatsApp », « Encaisser pour un autre membre », « Retour aux cotisations ».

#### User Scenarios & Testing

*Test indépendant* : encaisser 700 pour 1 000 dus ; la vue annonce 300 MRU restants.

1. **Quand** j'ouvre la vue, **alors** les mois dus sont choisis et le montant reçu est égal au dû.
2. **Quand** j'ajoute ou retire un mois, **alors** le montant reçu repart du nouveau dû.
3. **Étant donné** un montant plus petit, **alors** « Paiement partiel : il restera {montant} MRU à payer. » s'affiche et l'encaissement est possible ; au téléphone, la dernière période est marquée « Partielle ».
4. **Étant donné** un montant plus grand, **alors** l'encaissement est bloqué avec « Le montant dépasse le dû. Ajoutez un mois d'avance ou corrigez-le. » et la raison « Montant supérieur au dû ».
5. **Étant donné** aucun mois, ou un montant nul, **alors** le bouton est grisé avec « Choisissez une période » ou « Indiquez le montant reçu ».

#### Textes propres au téléphone

- « Paiement partiel : la dernière période sera marquée Partielle, reste dû {montant} MRU. »
- « Le montant dépasse le dû ({montant} MRU). Ajoutez un mois payé d'avance ou corrigez le montant. »
- « Dans la langue du membre ({langue}) » et « Une recette « Cotisations » est créée dans la caisse, sur le compte choisi. »

#### Différences

- Le quatrième compte s'appelle « Banque » sur ordinateur et « Compte bancaire » au téléphone. Retenu : « Compte bancaire », comme dans la caisse.

#### Non dessiné

- Membre exempté.

#### Requirements

- **FR-001** : Un paiement DOIT toujours créer une opération de caisse.
- **FR-002** : Un paiement partiel DOIT solder les mois choisis du plus ancien au plus récent ; le dernier porte le reste.
- **FR-003** : Un mois déjà payé NE DOIT PAS être cliquable ; les autres se choisissent librement.
