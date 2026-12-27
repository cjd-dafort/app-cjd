### SPEC 013.6 — Vue « Caisse »

**Spec parente** SPEC 013 (US1, US8) · **Branche** `035-vues-caisse` · **Priorité** P1 · **Dépend de** 013, 011.2

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Caisse | BO-PC-Caisse |

#### Contenu de la vue

**Ordinateur**

- En-tête « Caisse », exercice, boutons « Transfert », « Recette », « Dépense » (principal).
- « Disponible » (« 4 comptes ») ; « Solde du mois » (« + 33 600 MRU », avec « + 62 500 / − 28 900 ») ; puis « Espèces » (« Compté le 30 sept. »), « Bankily » et « Masrvi » (« Mobile money »), « Compte bancaire » (« [Banque à confirmer] »).
- Bandeau « Septembre à clôturer » : « 41 opérations validées, écart de caisse 0 MRU. Espèces attendues aujourd'hui : 18 400 MRU. » et « Contrôler et clôturer ».
- Onglets « Toutes », « À valider », « Recettes », « Dépenses », « Transferts ». Filtres « Période », « Compte », « Catégorie », « Statut » (« À valider », « Enregistrée », « Validée »). Recherche « Libellé, tiers… ».
- Colonnes : « Date », « Libellé », « Catégorie » et « Reçu » (masquées quand la fiche est ouverte), « Compte », « Montant (MRU) », « Statut ». La plus récente en premier.
- Sélection : « Valider », « Justificatifs PDF ».

**Téléphone**

- « Disponible sur les 4 comptes », « Recettes du mois », « Dépenses du mois ».
- « 2 dépenses à valider », « 20 500 MRU · par un administrateur ».
- « Comptes » : toucher un compte filtre la liste ; « Tous les comptes » enlève le filtre.
- « Recette », « Dépense », « Transfert » ; « Contrôle de caisse et clôture du mois ».
- « Dernières opérations » : libellé, date, compte, montant, « À valider » ; ou « Aucune opération ce mois-ci sur ce compte. »

#### Messages

« {n} dépenses validées » (annulable 8 secondes), « Aucune dépense à valider dans la sélection », « Justificatifs réunis en un PDF ».

#### User Scenarios & Testing

*Test indépendant* : filtrer les dépenses sur Espèces ; la liste ne contient que celles-là.

1. **Quand** je clique sur une opération, **alors** sa fiche s'ouvre (SPEC 013.1, ou 013.8 si elle est à valider).
2. **Quand** je valide une sélection, **alors** seules les dépenses à valider changent.

#### Différences

- Le filtre par compte se fait en touchant la carte au téléphone, avec le filtre « Compte » sur ordinateur.

#### Non dessiné

- Opération refusée ou annulée dans la liste ; dépense saisie sans réseau ; caisse sans mois à clôturer.

#### Requirements

- **FR-001** : « Disponible » DOIT être la somme des soldes affichés.
- **FR-002** : Une validation groupée NE DOIT PAS valider les dépenses que j'ai saisies.
