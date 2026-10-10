# Data model — Qualité multi-formats

Aucune donnée persistée : ce sont des constantes de configuration de test.

| Entité | Champs | Valeurs |
|---|---|---|
| Format | `name`, `viewport` (largeur×hauteur), `touch` | `mobile` 390×844 tactile ; `desktop` 1440×900 |
| Largeur balayée | `width` | 360, 390, 768, 1024, 1440, 1920 (hauteur 900) |
| Seuil de performance | `profile`, `lcpMs`, `totalBytes`, `a11yScore`, `perfScore`, `seoScore` | mobile 4G lente et desktop : LCP ≤ 2500, poids ≤ 1 048 576, a11y ≥ 0,95 ; site : perf ≥ 0,9, SEO ≥ 0,95 |
| Rapport | `kind` (playwright, lighthouse), `profile/format`, `result`, `artifactPath` | conservé en artefact de CI |

Règles : la liste des écrans balayés = entrées de `navigation.ts` visibles pour le rôle de test + `/admin/connexion` + `/fr` + `/ar`. Un écran ajouté par une spec ultérieure entre dans le balayage sans modifier le test.
