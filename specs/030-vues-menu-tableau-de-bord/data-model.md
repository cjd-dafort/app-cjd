# Modèle de données

Aucune table ni migration. Vues calculées :

| Objet | Champs |
|---|---|
| `Dashboard.tiles` | `available {total, monthIncome, monthExpense}`, `dues {paid, expected}`, `members {active, upToDate}`, `actions {published, drafts}` ; chaque bloc absent si le rôle n'y a pas droit |
| `Dashboard.accounts[]` | `name`, `balance` |
| `TodoItem.type` | ajouts : `MONTH_TO_CLOSE` (`period`, `count`, `amount` = écart), `DUES_TO_REMIND` (`count`, `amount` = reste dû), `CARDS_TO_GENERATE`, `DONATION_NUMBERS` |
| `SearchResult` | `type` (`ACTION`, `NEWS`, `MEMBER`), `id`, `title`, `subtitle` |
| `AuditLogPage` | ajout : `tabs {all, finance, content, accounts}` |

Onglets du journal : Finances = Caisse, Membres (cotisations), Cartes, Rapports ; Contenu et messages = Contenu,
Messages ; Comptes et connexions = Utilisateurs, Connexion. « Paramètres » et « Autre » : « Tout » seulement.
