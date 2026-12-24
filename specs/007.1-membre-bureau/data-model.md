# Data model — SPEC 007.1

Migration `V022_3__board_member_registry_link.sql` :

| Colonne | Type | Règle |
|---|---|---|
| `board_member.registry_member_id` | `uuid` nul | référence `member(id) ON DELETE SET NULL` ; index |

- Pas d'unicité (une personne peut avoir plusieurs entrées au bureau).
- N-1 : colonne ajoutée et facultative ; l'ancienne API l'ignore et ne la modifie pas.
- `Actif` ↔ `Ancien` inchangé (SPEC 007) ; un retour à « Actif » prend la dernière place.
