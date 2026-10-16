## Contexte technique propre à la spec
- Endpoints : `GET /api/public/actualites?lang=&limite=`, `GET /api/public/actualites/{slug}?lang=`, CRUD `/api/admin/actualites`, `POST …/{id}/publier`, `POST …/{id}/programmer`.
- Programmation : `@Scheduled(cron = "0 * * * * *")` qui publie les actualités dues.
- Rendu Markdown côté serveur SSR avec liste blanche (gras, italique, listes, liens `https`).
- Image OG générée en variante 1200 × 630 (SPEC 003).
