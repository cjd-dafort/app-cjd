# Research — Qualité multi-formats

## R-01 Formats et projets Playwright
- **Decision** : `mobile` (390×844, tactile) et `desktop` (**1440×900**) pour tous les parcours existants ; `site-mobile` / `site-desktop` réutilisent ces viewports avec `baseURL` du site (4200) ; `widths` est un projet unique (desktop) dont le test redimensionne la fenêtre.
- **Rationale** : 1440 est la largeur de la maquette desktop (spec fonctionnelle v1.2) ; une seule exécution du balayage suffit (il fait varier lui-même la largeur).
- **Alternatives** : un projet Playwright par largeur (12 exécutions de la suite, trop long) ; garder 1280 (non conforme à la maquette).

## R-02 Contrôle du défilement horizontal
- **Decision** : après chargement stable, `document.documentElement.scrollWidth <= window.innerWidth` ; échec nommant écran + largeur ; les tableaux larges défilent dans leur conteneur.
- **Rationale** : mesure directe de NFR-07, indépendante du framework.
- **Alternatives** : comparaison de captures (fragile) ; règle CSS `overflow-x: hidden` (masque le défaut au lieu de le détecter, **interdit**).
- Liste des écrans : lue depuis `navigation.ts` + routes publiques de connexion ; compte de test connecté via le helper de `support.ts`.

## R-03 Lighthouse CI
- **Decision** : `@lhci/cli` en devDependency, deux fichiers `lighthouserc.{mobile,desktop}.json`, 3 exécutions (médiane), pages : `/fr`, `/ar` (site SSR) et `/admin/connexion` (seul écran du backoffice mesurable sans session). Seuils : LCP ≤ 2500 ms, poids total ≤ 1 Mo, accessibilité ≥ 0,95 (spec technique §13 ajoute perf ≥ 0,9 et SEO ≥ 0,95 sur le site, conservés).
- **Rationale** : prévu par la spec technique §13 et le schéma CI ; aucun poids ajouté au bundle (outil de dev).
- **Alternatives** : Lighthouse en script Node maison (maintenance) ; DevTools à la main (non reproductible, c'est l'écart actuel).
- **Limite assumée** : l'accessibilité des écrans du backoffice derrière session est couverte par axe dans Playwright (déjà en place, étendu aux deux formats), pas par Lighthouse.

## R-04 Site public en e2e
- **Decision** : `site.spec.ts` contre `npm run start:site` (SSR dev) ou le build servi ; vérifie accroche, photo, deux boutons visibles sans défilement, `dir="rtl"` et `lang="ar"` sur `/ar`, axe sans violation. Si l'API publique ne fournit pas de contenu, les repères `[À CONFIRMER]` valent contenu (aucune donnée inventée).
- **Alternatives** : mocks réseau (masquent le SSR réel).

## R-05 Pile absente / ports occupés (FR-007)
- **Decision** : un `globalSetup` Playwright interroge les trois URL (admin 4300, site 4200, API 8080/Mailpit 8025) et échoue avec la liste des commandes à lancer (`docker compose …`, `./mvnw spring-boot:run`, `npm run start:admin`, `npm run start:site`).
- **Rationale** : le conflit de ports de la spec 016 produisait des échecs obscurs.

## R-06 CI
- **Decision** : job `e2e` (services PostgreSQL + Mailpit, API en tâche de fond, deux serveurs front) et job `lighthouse` ; rapports Playwright et LHCI en artefacts (FR-006). Médiane de 3 mesures ; le job échoue sur seuil non tenu.
- **Alternatives** : e2e uniquement en local (contraire à IX et SC-005).

## R-07 Mise en œuvre progressive
- Les contrôles de largeur peuvent échouer sur les écrans sans mise en page desktop avant la spec 017 : c'est voulu (spec, Assumptions). Un écart déjà connu est marqué `test.fixme` avec référence à la 017, jamais supprimé.

## Mesures de référence (2026-10-10, médiane de 3 exécutions, `npm run lighthouse`)

Site servi par `serve:ssr:site` sans adresse d'API de production (repères `[À CONFIRMER]` rendus, pas de photo) :

| Profil | Page | LCP | Poids | Accessibilité | Performance | SEO |
|---|---|---|---|---|---|---|
| mobile 4G lente | `/fr` | 2 455 ms | 363 Ko | 1,00 | 0,95 | 1,00 |
| mobile 4G lente | `/ar` | 2 406 ms | 363 Ko | 1,00 | 0,95 | 1,00 |
| desktop | `/fr` | 527 ms | 363 Ko | 1,00 | 1,00 | 1,00 |
| desktop | `/ar` | 522 ms | 363 Ko | 1,00 | 1,00 | 1,00 |

- **Marge étroite en mobile** : 45 à 94 ms sous le seuil de 2 500 ms, sans photo d'accroche. À remesurer avec photo et Caddy (spec 012) ; la mesure de la spec 004 (DevTools, LCP 1,9 s) n'est pas comparable.
- **Limite assumée** : `/admin/connexion` n'est pas mesuré par Lighthouse (pas de serveur statique du backoffice avant la spec 012) ; son accessibilité est contrôlée par axe dans les parcours.

## Constats d'exécution (T006 à T015)

- **Balayage de largeurs** : 0 défilement horizontal sur tous les écrans livrés du backoffice, la connexion, `/fr` et `/ar`, aux six largeurs. Aucun `fixme` de largeur n'a été nécessaire : l'écart de la spec 017 porte donc sur la **mise en page** desktop (colonnes), pas sur un débordement.
- **Parcours de la 004 (`hero.spec.ts`, premier test)** : mis en `fixme`, puis rétabli après correction du renommage ADR-0008 incomplet : `home-page.html` (`idBase="hero-photo"`, seule modification de code applicatif de cette spec, validée par l'utilisateur) et une assertion de test qui attendait encore `accroche-mot-valeur`. Six parcours verts dans les deux formats.
- **`invitation.spec.ts`** : le lien « Paramètres · Utilisateurs » n'existe plus depuis la coque 016 (« Utilisateurs », derrière « Plus » au téléphone) : test corrigé.
- **Prérequis découverts** : l'API doit tourner avec `CJD_MEDIA_SERVE=true` (sinon aucun aperçu de photo) ; des serveurs `ng serve` hérités d'une session précédente pointaient vers un autre port d'API (8090) et faisaient échouer tous les parcours de connexion.
- **Instabilité** : `settings.spec.ts` (desktop) a échoué une fois dans la suite complète puis passé 6 fois sur 6 isolément et lors de la suite suivante ; à surveiller.
- **Durée** : suite complète (mobile, desktop, site, largeurs) en 2 min 48 s en local, bien sous le seuil de 15 min de SC-004.
