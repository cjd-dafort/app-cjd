# Plan : Nouvelle recette (013.4)

Extension du code de la SPEC 013 ; aucune dépendance ni route nouvelle.

## Décisions

- **Base** : `V036__income_donor_consent.sql` ajoute `donor_anonymous` et `donor_name_public` à `cash_transaction`
  (`NOT NULL DEFAULT false`, donc compatible N-1), avec contraintes d'exclusion (recette seulement, anonyme sans nom,
  citable avec nom) et un déclencheur qui interdit toute modification (FR-004). La garde existante n'est pas réécrite.
- **API** : `POST /api/admin/cashbook/…` accepte `donorAnonymous`, `donorNamePublic` (facultatifs) ; refusés hors
  catégorie « Don ». La fiche les renvoie ; une catégorie porte `donation: true` pour « Don ». Le nom reste le champ
  `payee`, déjà masqué au journal d'activité.
- **Front** : `transaction-form` (partagé) : interrupteurs pour « Don », libellé « Donateur », et pour la recette au
  téléphone « Effet sur le compte », « Enregistrer et saisir une autre », blocage et raison. Dépense et transfert
  inchangés (FR-010). Saisie protégée (SPEC 011.3) pour la recette. Fiche : la ligne du tiers indique « Anonyme » ou « peut être cité ».
- **Routes** : la route existante avec `?type=INCOME` est conservée (l'entrée suggérait une route dédiée).

## Écarts à la maquette signalés

- La fiche d'une opération montre le choix du donateur (non dessiné, FR-004).
- Noms de catégories enregistrés (« Don », « Autre ») au lieu des libellés de la planche.
- Au téléphone, piste éteinte des interrupteurs en #8A8474 et non #D5D0C2 (contraste insuffisant, accessibilité).
- Au téléphone, « Enregistrer et saisir une autre » est dans la page et la barre ne garde que « Enregistrer » (bouton
  non dessiné).
