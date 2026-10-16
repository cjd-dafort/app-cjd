# Bilan des revues — SPEC 016 (2026-10-10)

Lecture de code uniquement ; ni Playwright ni axe en navigateur n'ont tourné (ports 5432 et 8080 pris par d'autres projets).

## revue-spec
Aucun bloquant. FR-001 à FR-010 conformes. Écarts :
- **T024 partiel** : `bo-page-header` n'est utilisé que par `home` et `more` ; `settings`, `home-page`, `users`, `password` gardent leur `h1` propre (tâche rouverte, `[~]`).
- ~~T032 non exécuté~~ : exécuté et complété le 2026-10-10 (spec 019) : « Aller au contenu », pastille « N à compléter », bascule descendante et 1440 px sont couverts et verts.
- `treasurerTab` déclaré mais inutilisé tant que la SPEC 013 n'existe pas (voulu).

## revue-securite
Aucun critique, élevé ni moyen. Faibles :
- `rel="noreferrer"` ajouté sur « Voir le site » (corrigé).
- **Ouvert** : `SessionService.logout()` efface l'état local même si le POST échoue (hors périmètre de la coque ; à traiter avec la SPEC 001).
- **Ouvert** : `href="/"` de « Voir le site » reste sur l'origine du backoffice ; T029 demandait l'adresse issue de la configuration. À trancher avec `infra/` (Caddy) et l'URL publique.
- `E2E_PSQL` pourrait viser une autre base (garde-fou à envisager).

## revue-a11y-rtl
Aucun bloquant, aucune propriété physique. Corrigés : nom accessible de la carte (WCAG 2.5.3), marge du `nav` pour l'anneau de focus, focus rogné dans « Plus », `scroll-padding-bottom` avec `--tabbar-h`, « (nouvel onglet) » annoncé.
Ouverts : texte d'onglet à 11,5 px (maquette), pastille de messages sans « non lus » (écran non livré), `section aria-label` redondant avec le `h2` dans « Plus », tests axe des composants `ui` à vérifier.
