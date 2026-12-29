# Plan — Vues PC de la caisse (035)

Étend `specs/013-caisse/` (et 013.1 à 013.3) ; module `cashbook` et écrans `admin/pages/cash` existants. Aucune
dépendance ajoutée.

## API (`cashbook`)

- Paramètre `cjd.cashbook.validation-threshold` (5000, `CJD_CASH_VALIDATION_THRESHOLD`), rendu par
  `GET /accounts` (`validationThreshold`).
- Saisie : dépense « À valider » seulement au-dessus du seuil ; solde insuffisant = erreur de champ `amount` (dépense,
  transfert frais compris) au lieu de l'avertissement ; modification : même règle.
- Transfert : libellé obligatoire, justificatif accepté, `fee` facultatif → seconde opération (dépense « Frais
  financiers », même transaction, `fee_of_id`). Annuler le transfert annule les frais.
- `POST /transactions/{id}/undo-rejection` (administrateur auteur du refus, fenêtre de 8 s comme la validation).
- Clôture : une dépense de frais n'est pas comptée « sans justificatif ».
- Flyway `V035__cash_transfer_fee.sql` : colonne `fee_of_id` nullable, unique (compatible N-1).

## Front (`admin/pages/cash`)

Chaque vue est comparée à sa planche ; on ne change que les écarts, sur ordinateur (le téléphone ne change que là où
la règle métier l'impose : mentions du seuil, libellé de transfert obligatoire).

## Tests

JUnit (seuil, blocage, frais, annulation du refus, 401/403), Vitest, Playwright `cash*.spec.ts` mobile et desktop.
