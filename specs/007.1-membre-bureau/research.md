# Research — SPEC 007.1

## R-01 · Lien au registre et modules

`members` ne dépend pas de `team` : `team` lit `members::api` (`MemberDirectory`) sans cycle (`reports` et `cards` font
de même). Le `[NEEDS CLARIFICATION]` du plan-input est levé par le code : `/api/admin/board-members` pour le bureau,
`/api/admin/members` pour le registre.

## R-02 · Droits

`/api/admin/members` est réservé à ADMIN et TREASURER ; l'écran du bureau à ADMIN et EDITOR. Seul l'administrateur a les
deux : lui seul choisit et voit la fiche. `BoardMemberAdmin.registryLink` = `{linked, member}` ; `member` est nul pour un
éditeur. `BoardMemberInput.registryLink` absent = lien inchangé (éditeur, API N-1) ; présent sans être ADMIN = 403.

## R-03 · Recherche d'une fiche

Liste du registre chargée à l'ouverture de la recherche, filtrée dans le navigateur (`matches`, comme l'encaissement) :
aucune nouvelle route, et le nom cherché n'entre pas dans les journaux d'accès. Fiches anonymisées exclues.

## R-04 · Suppression, anonymisation et concurrence

- Suppression : `ON DELETE SET NULL`.
- Anonymisation : écoute synchrone de `MemberAnonymized`, qui vide le lien **et** incrémente la version : un
  enregistrement concurrent est refusé (409) au lieu de rétablir le lien.
- Nouveau lien : `MemberDirectory.lockIdentified` prend le verrou partagé de la fiche, donc attend une anonymisation en
  cours et refuse ensuite la fiche.

## R-05 · Statut dans le formulaire

`BoardMemberInput.status` facultatif : absent = inchangé. Une seule requête, une seule transaction ; `PUT …/status` reste
pour « Réactiver ». Le journal garde l'entrée « passé en ancien » / « remis actif ».

## R-06 · Portrait

`ui-media-picker` reçoit `variant="portrait"` : aperçu rond 88 px, « Changer », « Recadrer », et « Retirer » (le portrait
est facultatif). Ni description ni suppression du média.

## R-07 · Écarts avec les planches

Années de mandat absentes ; « L'équipe » au lieu de « Notre équipe » ; « Retirer » ajouté au portrait ; barre d'onglets
conservée ; pour l'éditeur, une phrase remplace le champ du registre ; statut masqué à l'ajout (un ajout est « Actif »).
