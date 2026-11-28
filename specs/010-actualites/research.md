# Research — SPEC 010 Actualités

## R1 — Publication programmée
- **Decision** : `NewsPublisher` avec `@Scheduled(cron = "0 * * * * *", zone = "Africa/Nouakchott")` ; requête `UPDATE … SET status='PUBLISHED', published_at=scheduled_for WHERE status='SCHEDULED' AND scheduled_for <= now()` dans une transaction, puis événement `NewsChanged` (invalidation du cache public). Idempotent : rejouer ne republie rien. Chaque publication automatique est inscrite au journal d'audit au nom de l'utilisateur qui a programmé.
- **Rationale** : planificateur déjà activé (`common/SchedulingConfig`) ; une seule instance d'API (spec technique) → pas de verrou distribué.
- **Alternatives** : publication « paresseuse » à la lecture (filtre `scheduled_for <= now()`) — rejetée : le site et le backoffice divergeraient. La lecture publique ne montre que `PUBLISHED` / `PUBLISHED_MODIFIED` (version publiée) ; une actualité `SCHEDULED` reste masquée jusqu'au passage du planificateur (≤ 60 s, SC-003).

## R2 — Markdown restreint
- **Decision** : stocker du Markdown dans `body_fr/body_ar` ; rendu côté API avec **commonmark-java** : `escapeHtml(true)`, `sanitizeUrls(true)`, extensions désactivées ; un `NodeRenderer`/`AttributeProvider` n'émet que `p, strong, em, ul, ol, li, a, br` ; les liens non `https:` sont rendus en texte ; `rel="noopener nofollow" target="_blank"`. Titres, images, code, tableaux → rendus en paragraphe texte. L'API renvoie `bodyHtml` déjà nettoyé ; le site l'injecte via `[innerHTML]` (sanitizer Angular en seconde barrière).
- **Rationale** : rendu unique et testé côté serveur (JUnit), aucun poids front (> 20 ko évité), cohérent avec « nettoyé à l'affichage ».
- **Alternatives** : `marked` + DOMPurify côté site (≈ 45 ko, au-dessus du seuil) ; Markdown → HTML stocké (perte du format structuré, FR-004).

## R3 — Éditeur backoffice
- **Decision** : `textarea` + barre d'outils (Gras, Italique, Liste, Lien) qui insère la syntaxe Markdown, avec aperçu rendu par l'API (`POST /api/admin/news/preview-body`). Pas d'éditeur WYSIWYG.
- **Rationale** : léger, fonctionne au téléphone (SC-001), RTL natif.

## R4 — Slug
- **Decision** : généré depuis `title_fr` (translittération ASCII, minuscules, tirets, ≤ 80 car.) ; collision → suffixe `-2`, `-3`… ; recalculé tant que `first_published_at IS NULL`, figé ensuite ; contrainte `UNIQUE`. Slug identique en AR.

## R5 — Image Open Graph 1200 × 630
- **Decision** : la couverture garde l'emplacement `NEWS` (3:2, maquettes) ; le module `media` génère en plus, pour cet emplacement seulement, une variante `og` (JPEG, bande centrée 1200:630 prise dans la zone recadrée, 1200 px au plus, jamais agrandie), hors `srcset`, régénérée à chaque recadrage ; exposée par `MediaApi.shareImage(mediaId)` (repli : plus grand JPEG pour un média sans variante `og`). Sans image de couverture : aucune balise `og:image`, `twitter:card=summary` (pas d'image inventée).
- **Rationale** : WhatsApp exige une URL absolue, < 300 ko, ratio ~1,91:1 (SC-002).

## R6 — Balises OG et SSR
- **Decision** : le `SeoService` existant reçoit une méthode `forNews(item, lang)` : `og:type=article`, `og:title`, `og:description=summary`, `og:image`(+`width/height`), `og:url` canonique, `og:locale` `fr_FR`/`ar_AR`, `hreflang`. Rendu SSR → visible des robots de WhatsApp/Facebook. L'aperçu du backoffice consomme `GET /api/admin/news/{id}/share-preview` qui renvoie exactement ces valeurs.

## R7 — Dépublication et AR incomplet
- **Decision** : dépubliée → 404 bilingue (hypothèse de la spec). AR incomplet (titre, résumé ou texte AR vide) → absente de `/ar`, 404 sur `/ar/actualites/<slug>`, et `NewsApi.missingArabic()` exposé pour le tableau de bord (SPEC 011).

## R8 — Date dans le passé
- **Decision** : `schedule` refusé (422, `scheduledFor` « doit être dans le futur ») si `scheduledFor`, tronquée à la minute, n'est pas strictement postérieure à la minute courante (`truncate(scheduledFor) <= truncate(now)`). Même règle partout (spec, contrat, T032).

## R9 — Version de travail et journal (constitution VI)
- **Decision** : modifier une actualité publiée écrit dans `draft` (statut `PUBLISHED_MODIFIED`) ; le site garde la version publiée jusqu'à « Publier ». « Abandonner les modifications » vide `draft`. Toutes les opérations passent par le journal d'audit existant (comme `ActionAuditLogTests`).
- **Rationale** : principe VI et modèle `ACTUALITE.brouillon` de la spec technique ; même mécanique que les actions (SPEC 006).
- **Alternatives** : modification directe de la version publiée — rejetée (violation de VI).

## R10 — Maquettes (T001, lues dans l'artifact distant le 2026-11-28)
Planches lues : `BO-Mobile-Actualites`, `BO-Mobile-Actualite`, `BO-PC-Actualites`, `Site-Actualites`, `Site-Actualites-Desktop`, `Site-Article`, `Site-Article-Desktop`.
- Backoffice : sélecteur de statut Brouillon / Programmé / Publié ; « Programmé » affiche « Date et heure de publication » (`datetime-local`) ; aperçu de partage WhatsApp / Facebook dans l'éditeur ; filtres Toutes / Publiées / Brouillons ; onglets FR / AR au téléphone, deux colonnes sur ordinateur ; barre B / I / Liste / Lien.
- Écarts assumés : la maquette n'a pas d'état « Modifications non publiées » (ajouté pour la constitution VI, boutons « Publier les modifications » / « Abandonner les modifications ») ; l'heure saisie est celle de Nouakchott (UTC toute l'année) ; « Recadrer » passe par le sélecteur de média existant.
- Site : section « Actualités » (titre, phrase d'introduction, 1ʳᵉ carte en grand puis lignes compactes au téléphone, 3 cartes sur ordinateur) ; page article avec fil d'Ariane, date, titre, résumé, image, texte, partage WhatsApp / Facebook / copie du lien, « Nous soutenir », « Autres actualités » (2). La mention de lieu (« · Dafort ») de la maquette n'est pas un champ de la spec : non reprise.
