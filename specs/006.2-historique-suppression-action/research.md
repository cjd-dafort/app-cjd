# Research — SPEC 006.2 Historique et suppression d'une action

Point de départ : SPEC 006 livrée (`specs/006-actions/`), code du module `content` (`Action`, `ActionService`,
`ActionAdminController`, `ActionAuthorizations`), éditeur `web/projects/admin/src/app/pages/actions/action-editor.*`.
Constat préalable : la suppression (ADMIN, journal `action.deleted`, photos conservées) est livrée ; aucun historique
de versions n'existe ; l'éditeur n'a pas de garde des modifications non enregistrées.

## R-01 — Stockage des versions

- **Decision** : table `action_revision` ; une ligne = un instantané complet du contenu, au format `ActionContent`
  (le même JSON que la colonne `action.draft`), en `jsonb`.
- **Rationale** : réutilise le record et sa sérialisation existants (aucun nouveau mapping) ; restaurer = recopier un
  `ActionContent` ; volume minime (quelques dizaines d'actions, quelques versions chacune, < 2 Ko par ligne).
- **Alternatives** : stocker des différences (restaurer devient une recomposition fragile) ; table d'audit générique
  type Envers (dépendance et schéma de plus, ne colle pas à la notion « version de travail / en ligne »).

## R-02 — Ce qui crée une version

- **Decision** : `create` → `CREATED` ; `save` → `SAVED` seulement si `Action.saveDraft` renvoie vrai (contenu
  changé) ; `publish` → `PUBLISHED` (instantané du contenu mis en ligne) ; `restore` → `RESTORED`. Dépublier et
  réordonner n'écrivent pas de version (spec, Clarifications). Écriture dans la même transaction que l'opération.
- **Rationale** : FR-001 ; `saveDraft` sait déjà détecter l'absence de changement.
- **Alternatives** : écouteur d'événement Modulith après validation (perdrait l'atomicité : une version pourrait
  manquer).

## R-03 — Libellés « Version de travail », « En ligne », « Non publiée »

- **Decision** : calculés à la lecture, pas stockés. Version en ligne = la `PUBLISHED` la plus récente si
  `action.isOnline()`. Version de travail = la plus récente de toutes, si elle n'est pas la version en ligne (statut
  `DRAFT` ou `PUBLISHED_MODIFIED`). Les autres sont « anciennes » : libellé « Publiée » pour `PUBLISHED`,
  « Brouillon » sinon ; elles seules sont restaurables.
- **Rationale** : un seul endroit de vérité (le statut de l'action) ; dépublier ou republier ne demande aucune mise à
  jour des versions.
- **Cas** : `saveDraft` qui revient au contenu publié efface le brouillon ; la dernière version (`SAVED`) a alors le
  même contenu que la version en ligne. Règle : si le statut est `PUBLISHED`, la plus récente version n'est pas
  marquée « Version de travail » ; la `PUBLISHED` la plus récente porte « En ligne ».

- **Doublon enregistrement + publication** : l'éditeur enregistre avant de publier ; la liste masque une `SAVED` dont la
  version suivante est une `PUBLISHED` de même contenu et de même auteur, et dont tous les changements figurent dans le
  résumé de cette publication. Filtre à la lecture seule
  (`ActionService.publishedAsIs`) : rien n'est retiré de la base, rôles et résumés sont calculés avant le filtre.
  Jamais masquées : `CREATED`, `RESTORED`, la plus ancienne version, un enregistrement publié par quelqu'un d'autre ou
  avant la première publication (son résumé ne nomme aucun champ).

## R-04 — Résumé de ce qui a changé

- **Decision** : calculé par l'API à la lecture, en comparant chaque version à la précédente ; renvoyé sous forme
  structurée (`changes: [{field, language, kind, count}]`) ; mis en phrases françaises par le backoffice
  (`revision-summary.ts`, testé avec Vitest), trois changements nommés au plus puis « et N autres modifications ».
  Référence de comparaison : une `PUBLISHED` se compare à la **publication précédente** (ce qui a changé sur le
  site : « Photo recadrée · 2 résultats ajoutés » dans les planches) ; les autres versions à la version qui les
  précède immédiatement.
  Cas particuliers : première version → `CREATED` (« Création de l'action ») ; première `PUBLISHED` → « Première
  publication » ; `RESTORED` → « Version du <date> restaurée » (date de la version d'origine) ; plus ancienne version
  d'une action qui n'est pas `CREATED` (reprise par la migration, R-07) → indicateur `initial`, `changes` vide,
  « Version initiale (avant l'historique) » — prioritaire sur « Première publication », qu'on ne peut pas affirmer.
- **Rationale** : la comparaison exige les instantanés (côté API) ; les libellés relèvent de l'interface (backoffice
  en français, aucun texte en dur côté `site` n'est concerné).
- **Alternatives** : résumé stocké à l'écriture (texte figé, intestable sans base) ; diff côté front (il faudrait
  envoyer tous les instantanés).

## R-05 — Pagination

- **Decision** : 20 versions par page, curseur `before=<revisionId>` (UUID v7, donc ordonné par création) ; l'API lit
  **toutes** les versions de l'action (quelques dizaines, < 2 Ko chacune), calcule rôles et résumés sur l'ensemble,
  puis découpe la page ; réponse `{ items, hasMore }`. (Simplification de mise en œuvre : évite la lecture d'une
  21ᵉ ligne et de la version publiée précédente.)
- **Alternatives** : pagination par numéro de page (décalage si une version s'ajoute pendant la lecture).

## R-06 — Restauration

- **Decision** : `POST …/revisions/{revisionId}/restore` avec `{ version }` (verrou optimiste de la 006, même 409 et
  même message nommant l'auteur et l'heure). Refus 409 `REVISION_NOT_RESTORABLE` si la version est la version de
  travail ou la version en ligne ; 404 si la version n'appartient pas à l'action. Si le contenu est identique à la
  version de travail : 200 avec `unchanged: true`, aucune version écrite. Sinon `Action.saveDraft(content)` (réutilise
  la logique de statut), version `RESTORED` avec `restored_from_id`, journal `action.restored`.
- **Photo absente** : si la photo de la version n'existe plus dans la médiathèque (`media.api`), le contenu est
  restauré avec `photoId = null` et la réponse porte un avertissement `PHOTO_MISSING` ; la règle de publication de la
  006 (photo obligatoire) bloque ensuite la publication.
- **Mise en avant** : recopiée telle quelle ; la règle « une seule mise en avant par année » de la 006 s'applique à la
  publication (aucun changement).

## R-07 — Versions initiales des actions existantes

- **Decision** : dans la migration `V006_2__action_revisions.sql`, pour chaque action : une `PUBLISHED` construite
  depuis les colonnes publiées et `action_result` (si `published_at` non nul), auteur `published_by`, date
  `published_at` ; puis, si `draft` est non nul, une `SAVED` avec `draft`, auteur `updated_by`, date `updated_at` ;
  pour une action jamais publiée sans brouillon (cas impossible en 006 mais couvert) : une `CREATED`. Identifiants
  générés avec `uuidv7()` (PostgreSQL 18).
- **Auteurs** : `published_by`, `updated_by` ou `created_by` peuvent être nuls (données de démonstration, actions
  anciennes) ; la version garde alors un auteur nul, affiché « Auteur inconnu ». Les comptes ne sont jamais supprimés
  (seulement désactivés, SPEC 001.3) : `created_by` référence `users(id)` sans `ON DELETE`, comme la table `action`.
- **Rationale** : spec, Hypothèses ; aucune version inventée ; une seule migration, transactionnelle.
- **Test** : test de migration Testcontainers (base peuplée en V006, migration appliquée, versions vérifiées).

## R-08 — Suppression

- **Decision** : `action_revision.action_id` en `ON DELETE CASCADE` ; `ActionService.delete` inchangé (journal déjà
  écrit avec le titre). Les photos des anciennes versions ne comptent pas comme « utilisées » (`ActionMediaUsage`
  inchangé) : la médiathèque peut les supprimer, d'où R-06 « photo absente ».
- **Confirmation** : `bo-confirm-dialog` existant (dialogue modal, focus rendu) ; texte des planches ; variante pour
  une action non en ligne (« « <titre> » n'est pas en ligne. Ses photos restent dans la médiathèque. ») ; libellé du
  bouton « Supprimer » au téléphone, « Supprimer l'action » sur ordinateur ; mention « Réservé aux administrateurs.
  L'action est inscrite au journal. » sur ordinateur. Vérifier que `bo-confirm-dialog` se présente en feuille du bas
  sous 1024 px (sinon ajouter la variante au composant, motif réutilisable).

## R-09 — Écran d'historique

- **Decision** : route enfant `actions/:id/history` (composant `ActionHistory`). Au téléphone, écran plein comme
  l'éditeur (la liste est masquée) ; sur ordinateur, la page remplace la liste et l'éditeur dans la zone de contenu
  (planche `BO-PC-Action-Historique` : pas de colonne de liste). Frise en `<ol>` ; chaque « Restaurer » a pour nom
  accessible « Restaurer la version « <libellé> » du <date> ». Après restauration : message, retour à l'éditeur
  `actions/:id`.
- **Garde des modifications non enregistrées** : absente de l'éditeur des actions ; ajoutée pour le lien
  « Historique » seulement (dialogue « Quitter sans enregistrer ? » avec `bo-confirm-dialog`) — l'étendre à toute
  la navigation sort du périmètre.

## R-10 — Écarts avec les planches (pour `verification-maquette`)

- Résumé « Photo recadrée » non produit (cadrages sur la photo, spec Clarifications).
- Lien « Voir les versions précédentes » sous la frise (pagination), absent des planches.
- Variante du texte de suppression pour une action non en ligne.

## R-11 — Glossaire

- Ajouter à `docs/glossary.md` avant le code : « Version d'une action » = `revision` (`action_revision`), « Restaurer
  une version » = `restore` (distinct de « Restauration » de sauvegarde, `infra/backup/restore.sh`), « Historique »
  = `history` (route du backoffice).
