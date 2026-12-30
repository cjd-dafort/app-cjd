# Data model — SPEC 015.3

Aucune table, aucune migration, aucun état enregistré nouveau.

| Ligne affichée | Source | Champs |
|---|---|---|
| Catégorie | `AnnualReport.incomeByCategory` / `expenseByCategory` | type, libellé, montant, part (du type) |
| Subvention | `GrantDto` | bailleur (ou partenaire), objet, reçu, dépensé, reste, statut affiché |
| Compte | `AnnualReport.accounts` | nom, ouverture, entrées, sorties, clôture, actif |

Statut affiché : `GRANTED` « Accordée » ; `CLOSED` « Clôturée » ; `ONGOING` « Soldée » si reçu > 0 et reste = 0, sinon
« En cours ».
