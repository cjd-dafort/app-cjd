### SPEC 013.3 — Vue « Contrôle et clôture »

**Spec parente** SPEC 013 (US6) · **Branche** `035-vues-caisse` · **Priorité** P2 · **Dépend de** 013.6, 011.3

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Cloture | BO-PC-Cloture |

#### Contenu de la vue

**Contrôle** (« 1. Contrôle de caisse · Espèces » au téléphone, « Contrôle de caisse, espèces » sur ordinateur) : « Solde théorique », « Montant compté », « Écart » calculé en direct, « Enregistrer le contrôle », « Dernier contrôle : 30 sept. par Dialla Camara, sans écart. »

**Clôture** (« 2. Clôturer septembre 2026 », ou « Clôturer septembre 2026 » sur ordinateur) : quatre vérifications, trois cochées et une en alerte :

- « Aucune opération de septembre à valider »
- « Contrôle des espèces fait le 30 septembre »
- « Tous les justificatifs de dépense présents ({n}) »
- « 1 cotisation encaissée sans reçu envoyé », avec « Le reçu manquant n'empêche pas la clôture. »

Puis « Recettes de septembre », « Dépenses de septembre », le solde de fin de mois des quatre comptes et, sur ordinateur, « Opérations ». Bouton « Clôturer septembre ».

#### Messages

« Contrôle enregistré, caisse juste », « Contrôle enregistré, écart à valider », « Septembre 2026 est clôturé ».

#### User Scenarios & Testing

*Test indépendant* : compter 18 000 pour 18 400 attendus, enregistrer, puis clôturer le mois.

1. **Étant donné** un écart, **alors** « L'écart crée une opération « Écart de caisse », à valider par un autre administrateur. » s'affiche.
2. **Étant donné** aucun écart, **alors** « Caisse juste. Le contrôle est enregistré avec la date et votre nom. » s'affiche.
3. **Quand** je clique « Clôturer septembre », **alors** « Clôturer septembre 2026 ? » prévient : « Aucune opération de septembre ne pourra plus être ajoutée ni modifiée. Une erreur se corrigera par une annulation datée d'octobre. », avec « Retour » et « Confirmer la clôture ».
4. **Quand** je confirme, **alors** la pastille « Clôturé » s'affiche, avec « Septembre est clôturé par {nom}, aujourd'hui. L'action est inscrite au journal. »

#### Textes propres au téléphone

- Écart : « L'écart crée une opération « Écart de caisse » à valider par un administrateur autre que vous. » ou « Caisse juste : le contrôle est enregistré avec la date et votre nom. »
- Confirmation : « Après la clôture, aucune opération de septembre ne pourra être modifiée ni ajoutée. Une erreur se corrigera par une annulation datée d'octobre. », avec « Retour » et « Clôturer ».

#### Non dessiné

- Clôture avec une opération encore à valider (point ouvert n° 29) ; clôture vue par un trésorier.

#### Requirements

- **FR-001** : « Clôturer septembre » DOIT être réservé aux administrateurs (pastille « Administrateur » au téléphone) ; le contrôle est ouvert au trésorier.
- **FR-002** : Les mois DOIVENT être clôturés dans l'ordre.
