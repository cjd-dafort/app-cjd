# Contrat — subventions (ADMIN, TREASURER)

Étend `specs/015-rapports-transparence/contracts/reports-api.yaml`. Anonyme : 401 ; éditeur : 403.

| Méthode | Chemin | Description |
|---|---|---|
| GET | `/api/admin/grants?status=` | `ONGOING` (défaut) réunit « Accordée » et « En cours » ; `CLOSED` ; `ALL` |
| POST, PUT | `/api/admin/grants`, `/api/admin/grants/{id}` | corps existant + `titleAr`, `status` ; `funder` ignoré si `partnerId` désigne un partenaire visible |
| GET | `/api/admin/grants/{id}/report` | lignes enrichies : `receiptId`, `receiptNumber`, `receiptContentType` |
| GET | `/api/admin/grants/{id}/allocatable?q=&type=&allDates=` | `{ total, items: [{ id, date, type, label, category, amount, status, outsidePeriod }] }`, 100 au plus, les plus récentes d'abord |
| POST | `/api/admin/grants/{id}/allocations` | corps `{ transactionIds }` (1 à 100) ; `200` rapport à jour ; tout ou rien |
| GET | `/api/admin/grants/{id}/report.pdf` | `rapport-subvention-AAAA-MM-JJ.pdf` |
| GET | `/api/admin/grants/{id}/report.xlsx` | `rapport-subvention-AAAA-MM-JJ.xlsx` |

`Grant` gagne `titleAr`, `partnerName` (partenaire lié, sinon `null`) et `receivedOverrun` ; `status` vaut `GRANTED`, `ONGOING` ou `CLOSED`.

**Retirés** : `POST …/close`, `POST …/reopen` (champ `status`), `GET …/report/export.csv` (R-04).

**Erreurs du lot** : `422 GRANT_CLOSED` ; `422 NOT_ALLOCATABLE` ou `409 ALREADY_ALLOCATED`, avec `transactionId` et le libellé dans `detail` ; `422` sur `transactionIds` si la liste est vide ou dépasse 100.

**Exports** : pièce jointe, `no-store`, `nosniff`, activité `report.exported` écrite dans la même transaction.
