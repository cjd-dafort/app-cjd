# ADR-0005 — Rendu du site public : Angular SSR

**Statut** : Accepté

**Contexte.** Le site doit être bien référencé, produire des aperçus de lien WhatsApp et Facebook (qui ne lisent pas le JavaScript), s'afficher vite sur réseau lent, et refléter une publication en moins d'une minute.

**Options.** SSR à la demande ; pré-rendu statique reconstruit à chaque publication ; SPA seule.

**Décision.** Angular SSR à la demande, hydratation incrémentale (`@defer` pour les blocs sous la ligne de flottaison), cache HTTP 60 s + `stale-while-revalidate` 10 min.

**Conséquences.**
- Un conteneur Node (~150-250 Mo de RAM) en plus.
- Le code du site doit être compatible serveur : pas d'accès direct à `window` ni `document` hors de `afterNextRender`.
- Le backoffice n'a pas besoin de SSR : il reste une SPA statique.

_Source : docs/reference/specification-technique-cjd.md §5._
