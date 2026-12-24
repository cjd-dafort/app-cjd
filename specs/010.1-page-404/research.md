# Research: Page introuvable (404)

## R1 — Existant

`pages/not-found/not-found.ts` (route `**`, pages actualité et transparence) pose déjà le code 404 ; il manque le dessin
des planches, la langue de l'URL et le `noindex`.

## R2 — Écarts assumés avec les planches

- « Voir les actualités » : pas de page de liste sur le site (`Site-Actualites` non livrée) ; lien vers `#news`.
- Logo : celui des paramètres publics, pas l'image de la planche ; absent, le nom seul.
- Arabe : les planches ne montrent que la version française ; textes arabes traduits `[À CONFIRMER]`.
- « 404 » en `gold-ink` et non en or : l'or sur sable ne fait que 1,6:1 (axe refuse ; WCAG 1.4.3 demande 3:1), même
  arbitrage que le jeton `muted`.
- Pas de lien d'évitement : l'en-tête n'a qu'un lien. Constat hors périmètre : celui de `cjd-site-header`
  (`href="#main"` avec `<base href="/">`) renvoie à l'accueil depuis `/fr/transparence` et `/fr/verifier`.
