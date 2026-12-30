# Contrat — exports des listes des rapports

`POST /api/admin/reports/{list}/export.{format}?year=YYYY`

- `list` : `categories`, `grants`, `accounts` ; `format` : `xlsx`, `pdf`.
- `year` : année de début de l'exercice (obligatoire pour `categories` et `accounts`, ignoré pour `grants`).
- Corps : `{ "ids": ["…"] }` — lignes à écrire, dans cet ordre ; une clé inconnue est ignorée. Au plus 10 000.
- 200 : fichier (`Content-Disposition: attachment`, `Cache-Control: no-store`) ; export inscrit au journal.
- 400 : exercice absent ou non commencé, `ids` absent ou invalide. 401 sans session. 403 éditeur, ou sans jeton CSRF.
  404 liste ou format inconnus.
