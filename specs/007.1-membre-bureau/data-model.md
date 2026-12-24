# Data model — SPEC 007.1

Migration `V022_3__board_member_registry_link.sql` :

| Colonne | Type | Règle |
|---|---|---|
| `board_member.registry_member_id` | `uuid` nul | référence `member(id) ON DELETE SET NULL` ; index |

- Pas d'unicité (une personne peut avoir plusieurs entrées au bureau).
- N-1 : colonne ajoutée et facultative ; l'ancienne API l'ignore et ne la modifie pas.
- `Actif` ↔ `Ancien` inchangé (SPEC 007) ; un retour à « Actif » prend la dernière place.
- Enregistrement et suppression simultanée de la fiche : `BoardMember` n'écrit que les colonnes modifiées
  (`@DynamicUpdate`), le lien vidé par la base n'est donc pas rétabli.
- Retour arrière vers la version N-1 : son API anonymise une fiche sans vider le lien. Avant de remettre la version
  courante, exécuter `UPDATE board_member SET registry_member_id = NULL WHERE registry_member_id IN (SELECT id FROM
  member WHERE anonymized_at IS NOT NULL)`.
- Journal : `board-member.registry-link` (« relié à une fiche du registre », « lien au registre retiré »), sans nom ni
  numéro de la fiche.
