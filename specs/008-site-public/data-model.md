# Modèle de données — SPEC 008

Migration `V008__about.sql` (module `content`). Aucune donnée de la maquette n'est insérée (constitution V).

## `about` (une seule ligne, `id = 1`)

| Colonne | Type | Règle |
|---|---|---|
| `id` | smallint PK | `CHECK (id = 1)` : une seule ligne, créée vide par la migration |
| `title_fr`, `title_ar` | varchar(90) | texte brut ; vide autorisé |
| `presentation_fr`, `presentation_ar` | varchar(400) | idem |
| `vision_fr`, `vision_ar` | varchar(220) | idem |
| `action_area_fr`, `action_area_ar` | varchar(80) | facultatif ; vide = masqué |
| `version` | integer | verrou optimiste (`@Version`) |
| `updated_at`, `updated_by` | timestamptz, uuid → `app_user` | auteur et heure de la dernière modification |

## `about_mission`

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid PK | |
| `label_fr` | varchar(80) NOT NULL | obligatoire |
| `label_ar` | varchar(80) | vide = mission masquée sur `/ar` |
| `position` | integer NOT NULL | 0 à 7 (pas de contrainte d'unicité : les missions sont remplacées en bloc, l'ordre des écritures de l'ORM ne la garantirait pas) |
| `about_id` | smallint FK → `about(id)` ON DELETE CASCADE | |

Contraintes : au plus 8 lignes (contrôlé par le service) ; caractères de contrôle et marques bidi refusés (`AboutValidation`,
même règle que la SPEC 004 FR-015).

## Lecture publique (par langue)

`AboutDisplay { title, presentation, vision, actionArea, missions[] }` ; chaque texte vide dans la langue demandée vaut `null`
(le site met un repère pour titre, présentation et vision, masque le reste) ; `missions` ne contient que les libellés non
vides dans la langue. La fiche (création, siège, récépissé) est lue dans les paramètres publics (SPEC 002), pas ici.

## Événements

`AboutChanged` (après validation) → vide le cache `about-public` ; journal d'activité par `AuditLogListener`.

## Autres sujets sans table

- `sitemap.xml`, `robots.txt` : calculés (`CJD_SITE_URL`, `TransparencyPresence`).
- Dernier contenu connu côté rendu serveur : mémoire du processus du site, hors base.
