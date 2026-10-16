## Contexte technique propre à la spec
- Angular SSR (`@angular/ssr`), routes `/:lang`, `/:lang/actualites/:slug` (SPEC 010).
- Données chargées côté serveur via `TransferState` pour éviter un second appel au navigateur.
- Animations : `IntersectionObserver` + CSS, pas de bibliothèque d'animation.
- Polices auto-hébergées (sous-ensembles latin et arabe), `font-display: swap`, préchargement de la police des titres.
- Images : `NgOptimizedImage` avec `srcset` (SPEC 003), photo d'accroche en `priority`.
- Cache : réponses SSR `Cache-Control: public, max-age=60, stale-while-revalidate=600`.
- Section « Transparence » : rendue seulement si `GET /api/public/transparence?lang=` renvoie un bilan publié (SPEC 015) ; absente du plan du site et du `sitemap.xml` sinon.