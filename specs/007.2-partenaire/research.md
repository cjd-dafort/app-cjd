# Research — SPEC 007.2

## R-01 · Signaler une subvention sans cycle entre modules

`reports` dépend déjà de `team::api` : `team` ne peut pas lire `reports`.

- **Décision** : `team::api` déclare l'interface `PartnerFundings` (titres des subventions d'un partenaire),
  implémentée par `reports` ; même motif que `MediaUsageProvider`.
- **Écarté** : nouvelle route dans `reports` ouverte aux éditeurs (élargit les droits du module financier).

## R-02 · Ce qu'un éditeur voit

`PartnerAdmin.funding` : `funded` (booléen) et `grantTitles`, vide pour un non-administrateur. Aucun montant.

## R-03 · Suppression et rapports

Le nom du bailleur est la colonne `grant_funding.funder`, saisie sur la subvention : il survit à la suppression.
La référence `ON DELETE SET NULL` (data-model.md) retire `partner_id`, sans changer la version de la subvention. Un
évènement applicatif ne suffisait pas : une écriture concurrente pouvait rétablir l'identifiant supprimé. `Grant`
n'écrit que les colonnes modifiées (`@DynamicUpdate`), pour qu'une clôture ne réécrive pas un ancien partenaire.

## R-04 · Subvention liée à un partenaire masqué

`GrantService` refusait tout `partnerId` non visible, donc toute modification d'une subvention dont le partenaire est
masqué. Un identifiant **inchangé** est désormais accepté ; le formulaire ajoute l'option « Partenaire masqué
(rattachement actuel) ».

## R-05 · Logo

`ui-media-picker` reçoit `variant="logo"` : aperçu 120 × 80 entier, « Remplacer » ; envoi, erreurs, glisser-déposer
et recadrage communs avec la variante photo. Ni description ni suppression du média.

## R-06 · Bascule

Nouveau composant `ui-switch` (troisième usage du motif) ; les deux usages existants ne sont pas modifiés ici.

## R-07 · Écarts avec les planches

« Ils nous soutiennent » → « Ils nous accompagnent » (titre réel) ; barre d'onglets conservée au téléphone ; bouton
« Recadrer » conservé ; note générique pour l'éditeur ; texte de confirmation adapté quand le partenaire est déjà
masqué ; l'aide du logo ajoute « carré de préférence » (SPEC 007, US2.6).
